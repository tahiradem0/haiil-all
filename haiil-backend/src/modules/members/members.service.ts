import { Injectable, InternalServerErrorException, NotFoundException, BadRequestException, UnauthorizedException, ForbiddenException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { JwtService } from '@nestjs/jwt';
import { Resend } from 'resend';
import { Cron, CronExpression } from '@nestjs/schedule';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { sanitizeAppReturnUrl } from '../../common/utils/return-url.util';
import {
  addisDateLabel,
  addisDateStr,
  addisDayRange,
  addisTimeLabel,
  CHECKOUT_STATUS,
  getTodayCheckedInMemberIds,
  getTodayMemberLogs,
  recordGymCheckIn,
  recordGymCheckOut,
  resetStaleCheckIns,
} from '../../common/utils/attendance.util';
import {
  DAYS_ORDER,
  normalizeWeeklySplit,
  generateWeeklyScheduleForStyle,
} from '../workout-ai/workout-adapter.engine';

@Injectable()
export class MembersService {
  private resend: Resend;

  // In-memory throttles. Good enough for a single-instance launch; move to
  // Redis/DB when the API is scaled horizontally.
  private otpRequests = new Map<string, number[]>();
  private pinFailures = new Map<string, { count: number; lockedUntil: number }>();
  private verifyAttempts = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {
    this.resend = new Resend(process.env.RESEND_API_KEY || 'dummy_key');
  }

  private assertGymOwnership(gymId: string, user?: any) {
    if (!user || user.role === 'superadmin') return;
    if (user.role === 'gym_admin' && user.gymId !== gymId) {
      throw new ForbiddenException('You can only manage records in your own gym.');
    }
  }

  private assertMemberRecordAccess(member: any, user?: any) {
    if (!user || user.role === 'superadmin') return;
    if (user.role === 'gym_admin') {
      if (member?.gymId !== user.gymId) {
        throw new ForbiddenException('You can only manage members in your own gym.');
      }
      return;
    }
    if (user.role === 'member') {
      const matchesAppUser = Boolean(user.id && member?.appUserId === user.id);
      const userCanon = this.canonicalContact(user.contact);
      const matchesContact = Boolean(
        userCanon &&
          (this.canonicalContact(member?.phone) === userCanon ||
            this.canonicalContact(member?.email) === userCanon),
      );
      if (!matchesAppUser && !matchesContact) {
        throw new ForbiddenException('You can only access your own membership record.');
      }
    }
  }

  private pruneRateLimitMaps(nowMs: number) {
    if (this.otpRequests.size > 1000) {
      for (const [k, times] of this.otpRequests.entries()) {
        const fresh = times.filter((t) => nowMs - t < 60 * 60 * 1000);
        if (fresh.length === 0) this.otpRequests.delete(k);
        else this.otpRequests.set(k, fresh);
      }
    }
    if (this.verifyAttempts.size > 1000) {
      for (const [k, rec] of this.verifyAttempts.entries()) {
        if (nowMs >= rec.resetAt) this.verifyAttempts.delete(k);
      }
    }
    if (this.pinFailures.size > 1000) {
      for (const [k, rec] of this.pinFailures.entries()) {
        if (rec.lockedUntil && nowMs >= rec.lockedUntil) this.pinFailures.delete(k);
      }
    }
  }

  async syncAppUsers() {
    const members = await this.prisma.gymMember.findMany({
      where: { appUserId: null }
    });
    let count = 0;
    for (const member of members) {
      const appUser = await this.prisma.app_users.findFirst({
        where: {
          OR: [
            { phone: member.phone },
            ...(member.email ? [{ email: member.email }] : [])
          ]
        }
      });
      if (appUser) {
        await this.prisma.gymMember.update({
          where: { id: member.id },
          data: { appUserId: appUser.user_id }
        });
        count++;
      }
    }
    return { synced: count };
  }

  private getAddisDateStr(offsetDays = 0, baseDate = new Date()) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Addis_Ababa',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(baseDate);
    const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
    const d = new Date(Date.UTC(Number(map.year), Number(map.month) - 1, Number(map.day)));
    d.setUTCDate(d.getUTCDate() + offsetDays);
    return d.toISOString().split('T')[0];
  }

  async generateQrPass(contact: string) {
    const clean = String(contact || '').trim();
    const altPhone = clean.startsWith('+251')
      ? '0' + clean.slice(4)
      : (clean.startsWith('0') ? '+251' + clean.slice(1) : clean);

    const appUser = await this.prisma.app_users.findFirst({
      where: {
        OR: [
          { phone: clean },
          { phone: altPhone },
          { email: { equals: clean, mode: 'insensitive' } },
        ],
      },
    });

    if (!appUser) {
      throw new NotFoundException('User not found');
    }

    let member = await this.prisma.gymMember.findFirst({
      where: { appUserId: appUser.user_id },
      include: { gym: true },
    });

    // If not found by appUserId, try finding by phone/email and link it automatically
    if (!member) {
      member = await this.prisma.gymMember.findFirst({
        where: {
          OR: [
            { phone: clean },
            { phone: altPhone },
            ...(appUser.phone ? [{ phone: appUser.phone }] : []),
            ...(appUser.email ? [{ email: { equals: appUser.email, mode: 'insensitive' as const } }] : []),
          ],
        },
        include: { gym: true },
      });
      if (member) {
        member = await this.prisma.gymMember.update({
          where: { id: member.id },
          data: { appUserId: appUser.user_id },
          include: { gym: true },
        });
      }
    }

    if (!member) {
      throw new NotFoundException('Active gym membership not found');
    }

    const crypto = require('crypto');
    const dateStr = this.getAddisDateStr(0);
    const expiresAt = Date.parse(`${dateStr}T23:59:59.999+03:00`);

    // Exact 10-character HMAC-SHA256 token matching Smart Door ESP32 firmware
    const rawData = `${appUser.user_id}:${dateStr}`;
    const token = crypto
      .createHmac('sha256', process.env.JWT_SECRET!)
      .update(rawData)
      .digest('hex')
      .substring(0, 10);

    const membershipActive =
      member.status === 'active' &&
      (!member.dueDate || this.getAddisDateStr(0, new Date(member.dueDate)) >= dateStr);

    return {
      success: true,
      valid: membershipActive,
      membershipActive,
      token,
      expiresAt,
      dateKey: dateStr,
      memberId: member.id,
      gymId: member.gymId,
      gymName: member.gym?.gymName || 'GYM',
      memberName: member.name || appUser.name,
      membershipType: member.plan || 'Premium',
      status: member.status,
    };
  }

  async scanQrPass(qrToken: string, gymId: string) {
    const crypto = require('crypto');
    try {
      const cleanToken = String(qrToken || '').trim();
      const dateStr = this.getAddisDateStr(0);
      let member: any = null;

      if (cleanToken.length === 10) {
        const candidates = await this.prisma.gymMember.findMany({
          where: { ...(gymId ? { gymId } : {}), appUserId: { not: null } },
          include: { gym: true },
        });
        for (const cand of candidates) {
          const expected = crypto
            .createHmac('sha256', process.env.JWT_SECRET!)
            .update(`${cand.appUserId}:${dateStr}`)
            .digest('hex')
            .substring(0, 10);
          if (expected === cleanToken) {
            member = cand;
            break;
          }
        }
        if (!member) throw new BadRequestException('Invalid or expired QR pass');
      } else {
        const parts = cleanToken.split('.');
        if (parts.length !== 2) throw new BadRequestException('Invalid token format');

        const data = parts[0];
        const signature = parts[1];
        const expectedSignature = crypto
          .createHmac('sha256', process.env.JWT_SECRET!)
          .update(data)
          .digest('hex');

        if (signature !== expectedSignature) {
          throw new BadRequestException('Invalid or forged token');
        }

        const payload = JSON.parse(Buffer.from(data, 'base64').toString('utf8'));
        if (Date.now() > payload.expiresAt) {
          throw new BadRequestException('Token has expired');
        }
        if (gymId && payload.gymId !== gymId) {
          throw new BadRequestException('Token is not valid for this gym');
        }

        member = await this.prisma.gymMember.findFirst({
          where: { appUserId: payload.userId, ...(gymId ? { gymId } : {}) },
          include: { gym: true },
        });
      }

      if (!member) {
        throw new NotFoundException('Membership not found');
      }

      await this.prisma.gymAttendanceLog.create({
        data: {
          memberId: member.id,
          gymId: member.gymId,
          status: 'Success',
          method: 'QR Scan',
        },
      });

      if (member.appUserId) {
        await this.updateUserStreak(member.appUserId, member.lastCheckIn, new Date(), member.gymId);
      }

      await this.prisma.gymMember.update({
        where: { id: member.id },
        data: { isCheckedIn: true, lastCheckIn: new Date() },
      });

      return { success: true, message: 'Checked in successfully', memberName: member.name, gymName: member.gym?.gymName };
    } catch (e) {
      if (e instanceof BadRequestException || e instanceof NotFoundException) {
        throw e;
      }
      throw new BadRequestException('Failed to process QR token');
    }
  }

  async addMember(gymId: string, name: string, phone: string, email: string | undefined, plan: string, duration: number) {
    // Determine the amount based on the plan and duration.
    // In a real app, you'd lookup the Gym's custom plan prices. We'll use defaults for now.
    let gym = await this.prisma.gymAdmin.findUnique({ where: { id: gymId } });

    // Fallback for dev environment if local storage has an old or mock ID
    if (!gym) {
      gym = await this.prisma.gymAdmin.findFirst({
        orderBy: { createdAt: 'asc' },
      });
      if (!gym) throw new NotFoundException('No gyms found in the database');
      gymId = gym.id; // Override gymId with the valid one
    }

    const cleanPlan = plan.trim();

    // Look up the specific plan in the database for this gym
    const gymPlan = await this.prisma.gymPlan.findFirst({
      where: {
        gymId,
        name: { equals: cleanPlan, mode: 'insensitive' }
      }
    });

    let basePrice = 1500;
    if (gymPlan) {
      basePrice = gymPlan.price;
    } else {
      // Fallback defaults if no plan matches in database yet
      if (cleanPlan.toLowerCase() === 'premium') basePrice = 2499;
      else if (cleanPlan.toLowerCase() === 'annual') basePrice = 15000;
    }

    const amount = basePrice * duration;

    // Check if user already exists in the app
    const appUser = await this.prisma.app_users.findFirst({
      where: {
        OR: [
          { phone },
          ...(email ? [{ email }] : [])
        ]
      }
    });

    // Create the GymMember
    const member = await this.prisma.gymMember.create({
      data: {
        gymId,
        name,
        phone,
        email,
        plan,
        planDuration: duration,
        status: 'pending',
        appUserId: appUser?.user_id || null,
      },
    });

    // Create the Bill
    const bill = await this.prisma.memberBill.create({
      data: {
        memberId: member.id,
        gymId,
        amount,
        plan,
        duration,
        gymName: gym.gymName,
        status: 'pending',
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // Due in 7 days
      },
    });

    return { message: 'Member added successfully', memberId: member.id, billId: bill.id };
  }

  private canonicalContact(raw: string): string {
    const clean = String(raw || '').trim();
    if (!clean) return '';
    if (clean.includes('@')) return clean.toLowerCase();
    const compact = clean.replace(/[\s\-()]/g, '');
    if (/^0[79]\d{8}$/.test(compact)) return `+251${compact.slice(1)}`;
    if (/^[79]\d{8}$/.test(compact)) return `+251${compact}`;
    if (/^251[79]\d{8}$/.test(compact)) return `+${compact}`;
    return compact;
  }

  private contactOrClauses(raw: string) {
    const clean = String(raw || '').trim();
    const canon = this.canonicalContact(clean);
    const altLocal = canon.startsWith('+251') ? `0${canon.slice(4)}` : clean;
    const altNoPlus = canon.startsWith('+') ? canon.slice(1) : clean;
    const phones = Array.from(new Set([clean, canon, altLocal, altNoPlus].filter(Boolean)));
    const clauses: any[] = phones.map((p) => ({ phone: p }));
    if (clean) {
      clauses.push({ email: { equals: clean, mode: 'insensitive' as const } });
    }
    return clauses;
  }

  /**
   * Resolve the app_user that owns a gym member. A member can have a linked
   * appUserId; when present it is authoritative. Falling back to a phone/email
   * lookup can be ambiguous when two app_users share a phone (e.g. a local
   * "0978..." row and a canonical "+251978..." row), which previously made PIN
   * login depend on arbitrary row order.
   */
  private async findAppUserForMember(member: any, orClauses: any[]) {
    if (member?.appUserId) {
      const linked = await this.prisma.app_users.findUnique({
        where: { user_id: member.appUserId },
      });
      if (linked) return linked;
    }
    return this.prisma.app_users.findFirst({
      where: { OR: orClauses },
      orderBy: { created_at: 'asc' },
    });
  }

  async requestOtp(contact: string) {
    const cleanContact = String(contact || '').trim();
    if (!cleanContact) {
      throw new BadRequestException('Phone number or email is required.');
    }
    const canonKey = this.canonicalContact(cleanContact);
    const orClauses = this.contactOrClauses(cleanContact);

    // Look up the member by phone or email (normalized)
    const member = await this.prisma.gymMember.findFirst({
      where: { OR: orClauses },
      orderBy: { joinDate: 'desc' }
    });

    if (!member) {
      // Do not reveal whether a contact is registered.
      return { message: 'If this account is registered, a verification code has been sent.' };
    }

    // Per-contact throttle: max 1 request/minute and 5/hour.
    const nowMs = Date.now();
    this.pruneRateLimitMaps(nowMs);
    const recent = (this.otpRequests.get(canonKey) || []).filter(
      (t) => nowMs - t < 60 * 60 * 1000,
    );
    if (
      recent.length >= 5 ||
      (recent.length > 0 && nowMs - recent[recent.length - 1] < 60 * 1000)
    ) {
      throw new BadRequestException(
        'Too many verification requests. Please try again later.',
      );
    }
    recent.push(nowMs);
    this.otpRequests.set(canonKey, recent);

    // Cryptographically secure 6-digit code.
    const verificationCode = crypto.randomInt(100000, 1000000).toString();
    const codeExpiresAt = new Date(nowMs + 15 * 60 * 1000); // 15 minutes

    await this.prisma.gymMember.update({
      where: { id: member.id },
      data: { verificationCode, codeExpiresAt }
    });

    const deliveryErrors: string[] = [];
    let delivered = false;

    // Send SMS if member has a phone number
    if (member.phone) {
      try {
        await this.sendSMS(
          member.phone,
          `Hello ${member.name}! Your Haiil Gym App verification code is: ${verificationCode}`
        );
        delivered = true;
      } catch (e: any) {
        deliveryErrors.push(e?.message || 'SMS delivery failed');
      }
    }

    // Send Email if member has an email
    if (member.email) {
      try {
        await this.sendEmail(
          member.email,
          `Your Haiil Verification Code`,
          `Hello ${member.name},\n\nYour verification code is: ${verificationCode}\n\nIt expires in 15 minutes.`
        );
        delivered = true;
      } catch (e: any) {
        deliveryErrors.push(e?.message || 'Email delivery failed');
      }
    }

    if (!delivered && (member.phone || member.email)) {
      throw new InternalServerErrorException(
        deliveryErrors[0] || 'Failed to deliver verification code',
      );
    }

    return { message: 'Verification code sent successfully' };
  }

  async verifyCode(contact: string, code: string) {
    if (!code || !/^\d{6}$/.test(String(code).trim())) {
      throw new BadRequestException(
        'A valid 6-digit verification code is required.',
      );
    }

    const cleanContact = String(contact || '').trim();
    const attemptKey = this.canonicalContact(cleanContact);
    const orClauses = this.contactOrClauses(cleanContact);

    // Throttle brute-force attempts per contact.
    const now = Date.now();
    this.pruneRateLimitMaps(now);
    const attempt = this.verifyAttempts.get(attemptKey);
    if (attempt && now < attempt.resetAt && attempt.count >= 10) {
      throw new BadRequestException('Too many attempts. Please request a new code.');
    }
    if (!attempt || now >= attempt.resetAt) {
      this.verifyAttempts.set(attemptKey, { count: 0, resetAt: now + 15 * 60 * 1000 });
    }

    const member = await this.prisma.gymMember.findFirst({
      where: {
        OR: orClauses,
        verificationCode: String(code).trim()
      },
      orderBy: { joinDate: 'desc' }
    });

    if (!member) {
      const current = this.verifyAttempts.get(attemptKey)!;
      current.count += 1;
      this.verifyAttempts.set(attemptKey, current);
      throw new BadRequestException('Invalid code or member not found');
    }

    this.verifyAttempts.delete(attemptKey);

    if (member.codeExpiresAt && member.codeExpiresAt < new Date()) {
      throw new BadRequestException('Verification code expired');
    }

    // Ensure app_user exists so the dashboard immediately shows "On App"
    let appUser = await this.findAppUserForMember(member, orClauses);

    if (!appUser) {
      const dummyPassword = await bcrypt.hash('pending_pin', 10);
      appUser = await this.prisma.app_users.create({
        data: {
          email: member.email || `${attemptKey || cleanContact}@haiil.app`,
          phone: member.phone || (cleanContact.includes('@') ? null : attemptKey),
          name: member.name,
          password_hash: dummyPassword
        }
      });
    }

    await this.prisma.gymMember.update({
      where: { id: member.id },
      data: {
        verificationCode: null,
        codeExpiresAt: null,
        appUserId: appUser.user_id,
        status: 'active'
      }
    });

    // Check if dummy password 'pending_pin' is NOT used, meaning pin is set
    const isPending = await bcrypt.compare('pending_pin', appUser.password_hash);
    const hasPin = !isPending;
    const existingProfile = await this.prisma.user_profiles.findUnique({
      where: { user_id: appUser.user_id },
    });
    const hasProfile = Boolean(
      existingProfile && (existingProfile.weight_kg || existingProfile.goal),
    );
    const primaryContact = member.phone || member.email || cleanContact;

    const access_token = this.jwtService.sign(
      {
        sub: appUser.user_id,
        contact: primaryContact,
        role: 'member',
        gymId: member.gymId,
      },
      { expiresIn: '30d' },
    );
    const otp_session = this.jwtService.sign(
      { contact: attemptKey || cleanContact, purpose: 'otp' },
      { expiresIn: '10m' },
    );

    return {
      message: 'Code verified successfully',
      memberId: member.id,
      hasPin,
      hasProfile,
      access_token,
      otp_session,
      member: {
        id: member.id,
        name: member.name,
        gymId: member.gymId,
        contact: primaryContact,
      },
    };
  }

  async setPin(contact: string, pin: string, otpSession?: string) {
    if (!otpSession) {
      throw new UnauthorizedException(
        'OTP verification is required before setting a PIN.',
      );
    }
    const cleanContact = String(contact || '').trim();
    const canon = this.canonicalContact(cleanContact);
    try {
      const payload: any = this.jwtService.verify(otpSession);
      if (
        payload?.purpose !== 'otp' ||
        this.canonicalContact(payload?.contact) !== canon
      ) {
        throw new Error('invalid session');
      }
    } catch {
      throw new UnauthorizedException('Invalid or expired OTP session.');
    }

    if (!pin || !/^\d{4}$/.test(String(pin))) {
      throw new BadRequestException('PIN must be exactly 4 digits.');
    }

    const orClauses = this.contactOrClauses(cleanContact);
    const member = await this.prisma.gymMember.findFirst({
      where: { OR: orClauses },
      orderBy: { joinDate: 'desc' },
    });

    if (!member) {
      throw new BadRequestException('Member not found');
    }

    const hashedPassword = await bcrypt.hash(String(pin), 10);

    let appUser = await this.findAppUserForMember(member, orClauses);

    if (!appUser) {
      appUser = await this.prisma.app_users.create({
        data: {
          email: member.email || `${canon || cleanContact}@haiil.app`, // Use contact as fallback email to satisfy unique constraint
          phone: member.phone || (cleanContact.includes('@') ? null : canon),
          name: member.name,
          password_hash: hashedPassword
        }
      });
    } else {
      appUser = await this.prisma.app_users.update({
        where: { user_id: appUser.user_id },
        data: { password_hash: hashedPassword }
      });
    }

    await this.prisma.gymMember.update({
      where: { id: member.id },
      data: {
        appUserId: appUser.user_id,
        status: 'active'
      }
    });

    const existingProfile = await this.prisma.user_profiles.findUnique({
      where: { user_id: appUser.user_id },
    });
    const hasProfile = Boolean(
      existingProfile && (existingProfile.weight_kg || existingProfile.goal),
    );
    const primaryContact = member.phone || member.email || cleanContact;
    const access_token = this.jwtService.sign(
      {
        sub: appUser.user_id,
        contact: primaryContact,
        role: 'member',
        gymId: member.gymId,
      },
      { expiresIn: '30d' },
    );

    return {
      message: 'PIN set and member activated successfully',
      memberId: member.id,
      appUserId: appUser.user_id,
      hasProfile,
      access_token,
      contact: primaryContact,
    };
  }

  async verifyPin(contact: string, pin: string) {
    const cleanContact = String(contact || '').trim();
    const key = this.canonicalContact(cleanContact);
    if (!key) {
      throw new BadRequestException('Phone number or email is required.');
    }
    const pinValue = String(pin || '').trim();
    if (!/^\d{4}$/.test(pinValue)) {
      throw new BadRequestException('PIN must be exactly 4 digits.');
    }
    const nowMs = Date.now();
    this.pruneRateLimitMaps(nowMs);
    const state = this.pinFailures.get(key);
    if (state?.lockedUntil && state.lockedUntil > nowMs) {
      throw new UnauthorizedException(
        'Too many incorrect attempts. Try again in 15 minutes.',
      );
    }

    const orClauses = this.contactOrClauses(cleanContact);
    const member = await this.prisma.gymMember.findFirst({
      where: { OR: orClauses },
      orderBy: { joinDate: 'desc' },
    });

    if (!member) {
      throw new BadRequestException('Member not found');
    }

    const appUser = await this.findAppUserForMember(member, orClauses);

    if (!appUser || !appUser.password_hash) {
      throw new BadRequestException('PIN not set up');
    }

    const isPending = await bcrypt.compare('pending_pin', appUser.password_hash);
    if (isPending) {
      throw new BadRequestException('PIN not set up. Please verify via OTP first.');
    }

    const isMatch = await bcrypt.compare(pinValue, appUser.password_hash);
    if (!isMatch) {
      this.logger.warn(
        `PIN mismatch for member ${member.id} (app user ${appUser.user_id})`,
      );
      const count = (state?.count || 0) + 1;
      this.pinFailures.set(key, {
        count,
        lockedUntil: count >= 5 ? Date.now() + 15 * 60 * 1000 : 0,
      });
      throw new UnauthorizedException('Incorrect PIN');
    }

    this.pinFailures.delete(key);
    const existingProfile = await this.prisma.user_profiles.findUnique({
      where: { user_id: appUser.user_id },
    });
    const hasProfile = Boolean(
      existingProfile && (existingProfile.weight_kg || existingProfile.goal),
    );
    const primaryContact = member.phone || member.email || cleanContact;
    const access_token = this.jwtService.sign(
      { sub: appUser.user_id, contact: primaryContact, role: 'member', gymId: member.gymId },
      { expiresIn: '30d' },
    );

    return {
      message: 'PIN verified successfully',
      memberId: member.id,
      appUserId: appUser.user_id,
      hasProfile,
      access_token,
      contact: primaryContact,
    };
  }

  async getMembersByGym(gymId: string) {
    const gym = await this.prisma.gymAdmin.findUnique({ where: { id: gymId } });
    if (!gym) {
      throw new NotFoundException('Gym not found');
    }
    const targetGymId = gym.id;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const members = await this.prisma.gymMember.findMany({
      where: { gymId: targetGymId },
      include: {
        bills: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        attendanceLogs: true,
        appUser: {
          include: {
            user_profiles: true,
            workout_logs: {
              orderBy: { logged_at: 'desc' },
              take: 1
            },
            attendance_logs: {
              where: { attended_date: { gte: today } }
            }
          }
        }
      },
      orderBy: { joinDate: 'desc' }
    });

    // A member is "in" only if they have a success log on the current Addis day.
    await resetStaleCheckIns(this.prisma);
    const checkedInIds = await getTodayCheckedInMemberIds(this.prisma, targetGymId);

    // Check for missing reward logs based on active rules
    const activeRules = await this.prisma.gamificationRule.findMany({
      where: { status: 'Active', OR: [{ gymId: null }, { gymId: targetGymId }] }
    });

    for (const m of members) {
      if (!m.appUser?.user_profiles || !m.appUserId) continue;
      const currentStreak = m.appUser.user_profiles.streak || 0;
      for (const rule of activeRules) {
        if (currentStreak >= rule.targetDays) {
          const existingLog = await this.prisma.rewardLog.findFirst({
            where: { userId: m.appUserId, ruleId: rule.id }
          });
          if (!existingLog) {
            await this.prisma.rewardLog.create({
              data: {
                userId: m.appUserId,
                gymId: targetGymId,
                ruleId: rule.id
              }
            });
          }
        }
      }
    }

    return members.map(m => {
      const expiryDate = new Date(m.joinDate);
      expiryDate.setMonth(expiryDate.getMonth() + m.planDuration);

      const latestBill = m.bills?.[0];
      const paymentStatus = latestBill
        ? (latestBill.status === 'paid' ? 'Paid' : 'Unpaid')
        : 'No Bill';

      return {
        id: m.id,
        name: m.name,
        phone: m.phone || '—',
        email: m.email || '—',
        plan: m.plan,
        planDuration: m.planDuration ? `${m.planDuration} Month(s)` : '—',
        planExpiry: expiryDate.toISOString().split('T')[0],
        appLinked: m.appUserId !== null,
        haiilUserId: m.appUserId,
        status: (m.status === 'active' && m.dueDate && new Date(m.dueDate) < today)
          ? 'Expired'
          : m.status === 'active' ? 'Active' : (m.status === 'frozen' ? 'Frozen' : 'Pending'),
        joinDate: m.joinDate.toISOString().split('T')[0],
        visits: m.attendanceLogs ? m.attendanceLogs.filter(l => l.status === 'Success').length : 0,
        paymentStatus,
        lastPayment: latestBill?.paidAt ? latestBill.paidAt.toISOString().split('T')[0] : null,
        billAmount: latestBill?.amount || 0,
        billPlan: latestBill?.plan || m.plan,
        paidAt: latestBill?.paidAt ? latestBill.paidAt.toISOString().split('T')[0] : null,
        checkedIn: checkedInIds.has(m.id),
        lastCheckIn: m.lastCheckIn
          ? (addisDateLabel(m.lastCheckIn) === addisDateStr()
              ? `Today · ${addisTimeLabel(m.lastCheckIn)}`
              : `${addisDateLabel(m.lastCheckIn)} · ${addisTimeLabel(m.lastCheckIn)}`)
          : '—',
        workoutStats: m.appUser?.user_profiles ? {
          currentStreak: m.appUser.user_profiles.streak,
          totalSessions: m.appUser.user_profiles.total_workouts,
          lastWorkout: m.appUser.workout_logs?.[0]?.logged_at
            ? m.appUser.workout_logs[0].logged_at.toISOString().split('T')[0]
            : '—'
        } : { currentStreak: 0, totalSessions: 0, lastWorkout: '—' }
      };
    });
  }

  // ============================================================
  // CRON JOBS
  // ============================================================
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT, { timeZone: 'Africa/Addis_Ababa' })
  async handleMidnightCheckInReset() {
    this.logger.log('Running daily midnight check-in reset (Africa/Addis_Ababa)...');
    try {
      const count = await resetStaleCheckIns(this.prisma);
      this.logger.log(`Check-in reset complete. Cleared ${count} stale member flag(s).`);
    } catch (err) {
      this.logger.error('Error during midnight check-in reset:', err);
    }
  }

  async deleteMemberById(id: string, user?: any) {
    const member = await this.prisma.gymMember.findUnique({ where: { id } });
    if (!member) throw new NotFoundException('Member not found');
    this.assertGymOwnership(member.gymId, user);

    // Delete associated bills first
    await this.prisma.memberBill.deleteMany({
      where: { memberId: id }
    });

    // Then delete the member
    await this.prisma.gymMember.delete({
      where: { id }
    });

    return { message: 'Member deleted successfully' };
  }

  async toggleFreeze(id: string, user?: any) {
    const member = await this.prisma.gymMember.findUnique({ where: { id } });
    if (!member) throw new NotFoundException('Member not found');
    this.assertGymOwnership(member.gymId, user);

    const newStatus = member.status === 'frozen' ? 'active' : 'frozen';
    await this.prisma.gymMember.update({
      where: { id },
      data: { status: newStatus }
    });

    return { message: `Member ${newStatus === 'frozen' ? 'frozen' : 'unfrozen'} successfully`, status: newStatus };
  }

  async changePlan(id: string, planName: string, duration: number, user?: any) {
    const member = await this.prisma.gymMember.findUnique({
      where: { id },
      include: { gym: true }
    });
    if (!member) throw new NotFoundException('Member not found');
    this.assertGymOwnership(member.gymId, user);

    // Look up the specific plan in the database for this gym
    const gymPlan = await this.prisma.gymPlan.findFirst({
      where: {
        gymId: member.gymId,
        name: { equals: planName, mode: 'insensitive' }
      }
    });

    let basePrice = 1500;
    if (gymPlan) {
      basePrice = gymPlan.price;
    } else {
      if (planName.toLowerCase() === 'premium') basePrice = 2500;
      else if (planName.toLowerCase() === 'annual') basePrice = 15000;
    }

    const amount = basePrice * duration;
    const now = new Date();

    // Reset joinDate to current timestamp for new plan cycle start
    await this.prisma.gymMember.update({
      where: { id },
      data: {
        plan: planName,
        planDuration: duration,
        joinDate: now
      }
    });

    // Create new pending bill for this plan change
    await this.prisma.memberBill.create({
      data: {
        memberId: member.id,
        gymId: member.gymId,
        amount,
        plan: planName,
        duration,
        gymName: member.gym.gymName,
        status: 'pending',
        dueDate: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000), // Due in 7 days
      },
    });

    return { message: 'Plan updated and bill generated successfully' };
  }

  async getPendingBillsByPhone(contact: string) {
    try {
      if (!contact) return [];
      const members = await this.prisma.gymMember.findMany({
        where: { OR: this.contactOrClauses(contact) },
        include: {
          bills: {
            orderBy: { createdAt: 'desc' }
          }
        }
      });

      const bills = members.flatMap(m => m.bills.map(b => ({
        id: b.id,
        gymName: b.gymName,
        amount: b.amount,
        plan: b.plan,
        duration: b.duration,
        status: b.status,
        paidAt: b.paidAt,
        dueDate: b.dueDate,
        createdAt: b.createdAt
      })));

      return bills;
    } catch (e) {
      console.error("Error fetching bills:", e);
      return [];
    }
  }

  async payBill(billId: string, appUserId?: string, user?: any) {
    const bill = await this.prisma.memberBill.findUnique({
      where: { id: billId },
      include: { member: true }
    });

    if (!bill) throw new NotFoundException('Bill not found');
    this.assertGymOwnership(bill.member?.gymId, user);
    if (bill.status === 'paid') throw new BadRequestException('Bill already paid');

    // Mark bill as paid
    await this.prisma.memberBill.update({
      where: { id: billId },
      data: {
        status: 'paid',
        paidAt: new Date(),
        appUserId: appUserId || null
      }
    });

    // Calculate new due date based on bill duration
    const newDueDate = this.calculateNewDueDate(bill.member?.dueDate, bill.duration || 1);

    // Mark member as active
    await this.prisma.gymMember.update({
      where: { id: bill.memberId },
      data: {
        status: 'active',
        dueDate: newDueDate,
        appUserId: appUserId || null
      }
    });

    // Also link the gym member if there's an app user
    if (appUserId) {
      await this.prisma.gymMember.updateMany({
        where: { phone: bill.member.phone },
        data: { appUserId }
      });
    }

    return { message: 'Bill paid and member activated' };
  }

  private async sendSMS(phone: string, message: string) {
    const apiKey = process.env.AFROMESSAGE_API_KEY;
    let sender = process.env.AFROMESSAGE_SENDER;
    if (sender === 'Haiil') sender = ''; // Omitting unregistered sender for test mode

    if (!apiKey) {
      console.log(`[MOCK SMS to ${phone}]: ${message}`);
      return;
    }

    try {
      let url = `https://api.afromessage.com/api/send?to=${encodeURIComponent(phone)}&message=${encodeURIComponent(message)}`;
      if (sender) {
        url += `&from=${encodeURIComponent(sender)}`;
      }

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
        }
      });

      const data = await response.json();
      console.log(`AfroMessage response:`, data);

      if (data.errors || data.acknowledge === 'error') {
        throw new Error(data.errors?.[0] || 'Unknown AfroMessage error');
      }
    } catch (error) {
      console.error(`Failed to send SMS to ${phone}:`, error);
      throw new InternalServerErrorException(`SMS Failed: ${error.message}`);
    }
  }

  private async sendEmail(to: string, subject: string, text: string) {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.log(`[MOCK EMAIL to ${to}]: ${subject}\n${text}`);
      return;
    }

    try {
      const response = await this.resend.emails.send({
        from: 'Haiil <onboarding@resend.dev>', // Use resend's test domain if no custom domain
        to: [to],
        subject: subject,
        text: text,
      });

      if (response.error) {
        throw new Error(response.error.message);
      }
    } catch (error) {
      console.error(`Failed to send email to ${to}:`, error);
      throw new InternalServerErrorException(`Email Failed: ${error.message}`);
    }
  }

  async getGymProfile(gymId: string) {
    const gym = await this.prisma.gymAdmin.findUnique({
      where: { id: gymId },
      include: {
        transactions: {
          orderBy: { createdAt: 'asc' }
        }
      }
    });

    if (!gym) {
      throw new NotFoundException('Gym not found');
    }

    // Compute next payment from the last payment date (subscriptionPaidAt + 1 month)
    let nextPayment: string;
    if (gym.subscriptionPaidAt) {
      const paidAt = new Date(gym.subscriptionPaidAt);
      const next = new Date(paidAt);
      next.setMonth(next.getMonth() + 1);
      nextPayment = next.toISOString().split('T')[0];
    } else {
      // Never paid — set to a past date so the guard will catch it
      nextPayment = '2000-01-01';
    }

    return {
      id: gym.id,
      gymName: gym.gymName,
      email: gym.email,
      phone: gym.phone,
      address: gym.address,
      maxCapacity: gym.maxCapacity,
      openingTime: gym.openingTime,
      closingTime: gym.closingTime,
      logoUrl: gym.logoUrl,
      gallery: gym.gallery,
      additionalPhones: gym.additionalPhones || [],
      additionalEmails: gym.additionalEmails || [],
      latitude: gym.latitude,
      longitude: gym.longitude,
      invoices: (gym.transactions || []).map(tx => ({
        id: `INV-${tx.id.substring(0, 8).toUpperCase()}`,
        date: tx.createdAt.toISOString().split('T')[0],
        amount: `${tx.amount.toLocaleString()} ${tx.currency} (${gym.subscriptionTier || 'Plan'})`,
        status: tx.status === 'completed' ? 'Paid' : tx.status
      })),
      haiilPlan: {
        tier: gym.subscriptionTier || 'Basic',
        price: gym.subscriptionPrice || 0,
        nextPayment,
        features: gym.subscriptionTier === 'Premium' ? ['Member Management', 'Smart Door Access Control', 'Automated Billing', 'Rank #1 on Marketplace', 'Nutrition App Integration'] :
          gym.subscriptionTier === 'Advanced' ? ['Member Management', 'Smart Door Access Control', 'Automated Billing'] :
            ['Member Management', 'Attendance Tracking', 'Basic Reporting']
      }
    };
  }

  async updateGymProfile(
    gymId: string,
    gymName: string,
    phone: string,
    address: string,
    maxCapacity: number,
    openingTime: string,
    closingTime: string,
    logoUrl?: string,
    gallery?: string[],
    additionalPhones?: string[],
    additionalEmails?: string[],
    latitude?: number,
    longitude?: number,
  ) {
    let gym = await this.prisma.gymAdmin.findUnique({ where: { id: gymId } });

    if (!gym) {
      gym = await this.prisma.gymAdmin.findFirst({ orderBy: { createdAt: 'asc' } });
      if (!gym) throw new NotFoundException('No gyms found');
    }

    const updated = await this.prisma.gymAdmin.update({
      where: { id: gym.id },
      data: {
        gymName,
        phone,
        address,
        maxCapacity: Number(maxCapacity),
        openingTime,
        closingTime,
        ...(logoUrl !== undefined && { logoUrl }),
        ...(gallery !== undefined && { gallery }),
        ...(additionalPhones !== undefined && { additionalPhones }),
        ...(additionalEmails !== undefined && { additionalEmails }),
        ...(latitude !== undefined && { latitude: Number(latitude) }),
        ...(longitude !== undefined && { longitude: Number(longitude) }),
      }
    });

    return {
      id: updated.id,
      gymName: updated.gymName,
      email: updated.email,
      phone: updated.phone,
      address: updated.address,
      maxCapacity: updated.maxCapacity,
      openingTime: updated.openingTime,
      closingTime: updated.closingTime,
      logoUrl: updated.logoUrl,
      gallery: updated.gallery,
      additionalPhones: updated.additionalPhones,
      additionalEmails: updated.additionalEmails,
      latitude: updated.latitude,
      longitude: updated.longitude,
    };
  }

  // --- Gym Subscription Plans ---

  async getPlansByGym(gymId: string) {
    const gym = await this.prisma.gymAdmin.findUnique({ where: { id: gymId } });
    if (!gym) {
      throw new NotFoundException('Gym not found');
    }
    const targetGymId = gym.id;

    let plans = await this.prisma.gymPlan.findMany({
      where: { gymId: targetGymId },
      orderBy: { createdAt: 'asc' }
    });

    // Auto-seed default plans if none exist for this gym yet
    if (plans.length === 0) {
      const defaultPlans = [
        { name: 'Basic', price: 1500, currency: 'ETB', duration: '1 Month', features: ['Gym access', 'Locker'] },
        { name: 'Premium', price: 2500, currency: 'ETB', duration: '1 Month', features: ['Gym access', 'Locker', 'Group classes', 'Sauna'] },
        { name: 'Quarterly Basic', price: 4000, currency: 'ETB', duration: '3 Months', features: ['Gym access', 'Locker', '3-month discount'] },
        { name: 'Annual', price: 20000, currency: 'ETB', duration: '12 Months', features: ['All Premium features', 'Priority booking', 'Free towels'] }
      ];

      for (const p of defaultPlans) {
        await this.prisma.gymPlan.create({
          data: {
            gymId: targetGymId,
            ...p,
            active: true
          }
        });
      }

      plans = await this.prisma.gymPlan.findMany({
        where: { gymId: targetGymId },
        orderBy: { createdAt: 'asc' }
      });
    }

    return plans;
  }

  async addPlan(gymId: string, data: { name: string; price: number; currency?: string; duration?: string; features?: string[] }) {
    const gym = await this.prisma.gymAdmin.findUnique({ where: { id: gymId } });
    if (!gym) {
      throw new NotFoundException('Gym not found');
    }
    const targetGymId = gym.id;

    return this.prisma.gymPlan.create({
      data: {
        gymId: targetGymId,
        name: data.name,
        price: Number(data.price),
        currency: data.currency || 'ETB',
        duration: data.duration || '1 Month',
        features: data.features || [],
        active: true
      }
    });
  }

  async updatePlan(planId: string, data: { name?: string; price?: number; currency?: string; duration?: string; features?: string[]; active?: boolean }, user?: any) {
    const plan = await this.prisma.gymPlan.findUnique({ where: { id: planId } });
    if (!plan) throw new NotFoundException('Plan not found');
    this.assertGymOwnership(plan.gymId, user);

    return this.prisma.gymPlan.update({
      where: { id: planId },
      data: {
        name: data.name,
        price: data.price !== undefined ? Number(data.price) : undefined,
        currency: data.currency,
        duration: data.duration,
        features: data.features,
        active: data.active
      }
    });
  }

  async deletePlan(planId: string, user?: any) {
    const plan = await this.prisma.gymPlan.findUnique({ where: { id: planId } });
    if (!plan) throw new NotFoundException('Plan not found');
    this.assertGymOwnership(plan.gymId, user);

    await this.prisma.gymPlan.delete({ where: { id: planId } });
    return { message: 'Plan deleted successfully' };
  }

  async getTransactionsByGym(gymId: string) {
    const gym = await this.prisma.gymAdmin.findUnique({ where: { id: gymId } });
    if (!gym) {
      throw new NotFoundException('Gym not found');
    }
    const targetGymId = gym.id;

    // Auto-generate pending bills for expired members
    const expiredMembers = await this.prisma.gymMember.findMany({
      where: {
        gymId: targetGymId,
        dueDate: { lt: new Date() }
      }
    });

    for (const member of expiredMembers) {
      const existingPending = await this.prisma.memberBill.findFirst({
        where: {
          memberId: member.id,
          status: { in: ['pending', 'Pending'] }
        }
      });
      if (!existingPending) {
        const plan = await this.prisma.gymPlan.findFirst({
          where: { gymId: targetGymId, name: member.plan }
        });
        const amount = plan ? plan.price * (member.planDuration || 1) : 0;
        await this.prisma.memberBill.create({
          data: {
            memberId: member.id,
            gymId: targetGymId,
            appUserId: member.appUserId,
            amount: amount,
            plan: member.plan || 'Basic',
            duration: member.planDuration || 1,
            gymName: gym?.gymName || '',
            dueDate: member.dueDate || new Date()
          }
        });
      }
    }

    const allBills = await this.prisma.memberBill.findMany({
      where: {
        gymId: targetGymId,
      },
      include: {
        member: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    return allBills.map(bill => {
      const displayDate = bill.paidAt || bill.createdAt;
      const monthKey = `${displayDate.getFullYear()}-${String(displayDate.getMonth() + 1).padStart(2, '0')}`;

      let method = '—';
      if (bill.status === 'paid') {
        method = bill.appUserId ? 'App' : 'Chapa';
      }

      return {
        id: bill.id,
        member: bill.member?.name || bill.gymName || 'Walk-in Member',
        phone: bill.member?.phone || '—',
        amount: bill.amount,
        type: bill.plan,
        duration: bill.duration ? `${bill.duration} Month(s)` : '—',
        date: displayDate.toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' }),
        month: monthKey,
        status: bill.status === 'paid' ? 'Success' : 'Pending',
        method
      };
    });
  }

  calculateNewDueDate(currentDueDate: Date | null | undefined, monthsToAdd: number): Date {
    const now = new Date();
    const baseDate = (currentDueDate && currentDueDate > now) ? currentDueDate : now;
    const newDate = new Date(baseDate);
    newDate.setMonth(newDate.getMonth() + monthsToAdd);
    return newDate;
  }

  async recordCashPayment(gymId: string, memberName: string, phone: string, planId: string, months: number, amount: number) {
    let targetGymId = gymId;
    let gym = await this.prisma.gymAdmin.findUnique({ where: { id: gymId } });
    if (!gym) {
      gym = await this.prisma.gymAdmin.findFirst({ orderBy: { createdAt: 'asc' } });
      if (!gym) throw new NotFoundException('No gyms found');
      targetGymId = gym.id;
    }

    // Try to find the plan to get the plan name
    let planName = 'Manual Payment';
    if (planId) {
      const plan = await this.prisma.gymPlan.findUnique({ where: { id: planId } });
      if (plan) planName = plan.name;
    }

    // Check if member already exists by phone under this gym
    let member = await this.prisma.gymMember.findFirst({
      where: {
        gymId: targetGymId,
        phone
      }
    });

    const newDueDate = this.calculateNewDueDate(member?.dueDate, months);

    if (!member) {
      member = await this.prisma.gymMember.create({
        data: {
          gymId: targetGymId,
          name: memberName,
          phone,
          status: 'active',
          plan: planName,
          planDuration: months,
          dueDate: newDueDate
        }
      });
    } else {
      // Update their plan and active status
      await this.prisma.gymMember.update({
        where: { id: member.id },
        data: {
          plan: planName,
          planDuration: months,
          status: 'active',
          dueDate: newDueDate
        }
      });
    }

    // Create a MemberBill and immediately mark it as paid via cash!
    const bill = await this.prisma.memberBill.create({
      data: {
        memberId: member.id,
        gymId: targetGymId,
        amount: Number(amount),
        plan: planName,
        duration: Number(months),
        gymName: gym.gymName,
        status: 'paid',
        paidAt: new Date(),
        dueDate: new Date()
      }
    });

    // Also record a GymTransaction
    await this.prisma.gymTransaction.create({
      data: {
        gymId: targetGymId,
        amount: Number(amount),
        currency: 'ETB',
        type: planName,
        status: 'completed'
      }
    });

    return { message: 'Cash payment recorded successfully', billId: bill.id };
  }

  async saveOnboardingProfile(contact: string, profile: any) {
    const orClauses = this.contactOrClauses(contact);
    const appUser = await this.prisma.app_users.findFirst({
      where: { OR: orClauses }
    });

    if (!appUser) {
      throw new NotFoundException('App user not found for the given contact');
    }

    const member = await this.prisma.gymMember.findFirst({
      where: { OR: orClauses },
      include: { gym: true },
      orderBy: { joinDate: 'desc' }
    });

    let gymName: string | null = null;
    if (member && member.gym) {
      gymName = member.gym.gymName;
    }

    const ageNum = profile?.age ? parseInt(profile.age, 10) : null;
    const heightNum = profile?.height_cm ? parseFloat(profile.height_cm) : null;
    const weightNum = profile?.weight_kg ? parseFloat(profile.weight_kg) : null;
    if (ageNum !== null && (Number.isNaN(ageNum) || ageNum < 13 || ageNum > 100)) {
      throw new BadRequestException('Age must be between 13 and 100');
    }
    if (heightNum !== null && (Number.isNaN(heightNum) || heightNum < 100 || heightNum > 250)) {
      throw new BadRequestException('Height must be between 100 and 250 cm');
    }
    if (weightNum !== null && (Number.isNaN(weightNum) || weightNum < 30 || weightNum > 250)) {
      throw new BadRequestException('Weight must be between 30 and 250 kg');
    }

    const data = {
      age: ageNum,
      sex: profile?.sex || 'male',
      height_cm: heightNum,
      weight_kg: weightNum,
      waist_cm: profile?.waist_cm ? parseFloat(profile.waist_cm) : null,
      neck_cm: profile?.neck_cm ? parseFloat(profile.neck_cm) : null,
      hip_cm: profile?.hip_cm ? parseFloat(profile.hip_cm) : null,
      goal: profile?.goal || 'muscle_gain',
      meals_per_day: String(profile?.meals_per_day_default || '3'),
      food_culture: profile?.food_culture || 'global',
      allergies: Array.isArray(profile?.allergies) ? profile.allergies : [],
      restrictions: Array.isArray(profile?.religious_restrictions) ? profile.religious_restrictions : [],
      conditions: Array.isArray(profile?.health_conditions) ? profile.health_conditions : [],
      disliked_foods: Array.isArray(profile?.disliked_foods) ? profile.disliked_foods : [],
      gym_name: gymName,
    };

    const savedProfile = await this.prisma.user_profiles.upsert({
      where: { user_id: appUser.user_id },
      create: {
        user_id: appUser.user_id,
        ...data,
      },
      update: data,
    });

    if (profile?.training_style) {
      await this.prisma.$executeRawUnsafe(
        `UPDATE user_profiles SET training_style = $2 WHERE user_id = $1::uuid`,
        appUser.user_id,
        String(profile.training_style),
      ).catch(() => {});
    }

    return { message: 'Profile saved successfully', profile: savedProfile };
  }

  async getMobileUserProfile(contact: string) {
    try {
      if (!contact) return { error: "No contact provided" };
      const orClauses = this.contactOrClauses(contact);

      const appUser = await this.prisma.app_users.findFirst({
        where: { OR: orClauses },
        include: {
          user_profiles: true,
        }
      });

      if (!appUser) {
        return { success: false, message: 'User not found' };
      }

      const member = await this.prisma.gymMember.findFirst({
        where: { OR: orClauses },
        include: { gym: true },
        orderBy: { joinDate: 'desc' }
      });

      const rawProfRows = await this.prisma.$queryRawUnsafe<any[]>(
        `SELECT * FROM user_profiles WHERE user_id = $1::uuid LIMIT 1`,
        appUser.user_id,
      ).catch(() => []);
      const profile: any = rawProfRows?.[0] || appUser.user_profiles || {
        streak: 0,
        total_workouts: 0,
        weight_kg: 0,
        height_cm: 0,
        waist_cm: 0,
        neck_cm: 0,
        hip_cm: 0,
        goal: '',
        age: 0,
        date_of_birth: null,
      };

      // Calculate attendance percentage
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const logs = await this.prisma.attendance_logs.count({
        where: {
          user_id: appUser.user_id,
          attended_date: { gte: thirtyDaysAgo }
        }
      });
      // Assume 30 days max for % calculation
      const attendancePercentage = Math.round((logs / 30) * 100);

      let capacity = 0;
      let maxCapacity = 0;
      let monthlyFee = 0;
      if (member?.gymId) {
        capacity = await this.prisma.gymMember.count({
          where: { gymId: member.gymId, isCheckedIn: true }
        });
        maxCapacity = member.gym?.maxCapacity || 100;

        if (member.plan) {
          const gymPlan = await this.prisma.gymPlan.findFirst({
            where: { gymId: member.gymId, name: member.plan }
          });
          if (gymPlan) {
            monthlyFee = gymPlan.price;
          }
        }
      }

      // Calculate today's hydration
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const hydrationLogsToday = await (this.prisma as any).hydration_logs.findMany({
        where: {
          user_id: appUser.user_id,
          logged_at: { gte: todayStart }
        }
      });
      const todayHydrationMl = hydrationLogsToday.reduce((sum, log) => sum + log.amount_ml, 0);

      // Check if they have a workout plan today to estimate calories
      const todayWorkout = await this.prisma.workoutPlan.findFirst({
        where: {
          user_id: appUser.user_id,
          date: { gte: todayStart }
        }
      });
      const todayCaloriesBurned = todayWorkout ? todayWorkout.calories : 0;
      const todayWorkoutDone = todayWorkout ? 1 : 0;

      const likedFoodRows = await this.prisma.user_feedback.findMany({
        where: { user_id: appUser.user_id, item_type: 'food', reaction: 'like' },
        select: { item_id: true },
      }).catch(() => []);

      return {
        id: appUser.user_id,
        name: member?.name || appUser.name,
        email: appUser.email,
        phone: appUser.phone,
        stats: {
          streak: profile.streak || 0,
          totalWorkouts: profile.total_workouts || 0,
          attendance: attendancePercentage > 100 ? 100 : attendancePercentage,
          weight: profile.weight_kg,
          height: profile.height_cm,
          waist: profile.waist_cm,
          chest: (profile as any).chest_cm,
          bodyFat: (profile as any).body_fat_percentage,
          goal: profile.goal,
          hydrationFactors: (profile as any).hydration_factors || [],
          todayHydrationMl: todayHydrationMl,
          todayCaloriesBurned: todayCaloriesBurned,
          todayWorkoutDone: todayWorkoutDone,
        },
        schedule: {
          customSplit:
            normalizeWeeklySplit((profile as any).custom_split) ||
            normalizeWeeklySplit(generateWeeklyScheduleForStyle(profile)),
          trainingDays: (profile as any).training_days,
        },
        fitness: {
          fitnessLevel: (profile as any).fitness_level || 5,
          trainingStyle: (profile as any).training_style || 'balanced',
          environment: (profile as any).workout_environment || 'gym',
          sessionDuration: (profile as any).session_duration_pref || 'standard',
          readinessEnergy: (profile as any).readiness_energy || 'normal',
          injuries: (profile as any).injuries || [],
          restrictions: (profile as any).restrictions || [],
        },
        nutrition: {
          dailyBudget: (profile as any).daily_budget || 'medium',
          mealsPerDay: (profile as any).meals_per_day || '3',
          mealsTodayOverride: (profile as any).meals_today_override ?? null,
          currentSickness: (profile as any).current_sickness || [],
          restrictions: (profile as any).restrictions || [],
          allergies: (profile as any).allergies || [],
          dislikedFoods: (profile as any).disliked_foods || [],
          likedFoodIds: likedFoodRows.map((r: any) => r.item_id),
          foodPreferences: (profile as any).food_preferences || {},
        },
        personal: {
          age: profile.age,
          dateOfBirth: (profile as any).date_of_birth,
          avatarColor: (profile as any).avatar_color,
        },
        gym: {
          name: member?.gym?.gymName || (profile as any).gym_name || 'Not Enrolled',
          membershipType: member?.plan || 'N/A',
          memberSince: member?.joinDate ? member.joinDate.toISOString().split('T')[0] : 'N/A',
          monthlyFee: monthlyFee,
          nextPaymentDate: member?.dueDate ? member.dueDate.toISOString().split('T')[0] : 'N/A',
          capacity,
          maxCapacity
        }
      };
    } catch (e) {
      console.error("Error fetching mobile profile:", e);
      return { success: false, message: 'Server error' };
    }
  }

  async updateMobileUserProfile(contact: string, data: Record<string, any>) {
    const clean = String(contact || '').trim();
    const altPhone = clean.startsWith('+251')
      ? '0' + clean.slice(4)
      : clean.startsWith('0')
        ? '+251' + clean.slice(1)
        : clean;
    const appUser = await this.prisma.app_users.findFirst({
      where: { OR: [{ phone: clean }, { phone: altPhone }, { email: { equals: clean, mode: 'insensitive' } }] },
    });

    if (!appUser) {
      throw new NotFoundException('User not found in app users');
    }

    await this.prisma.$executeRawUnsafe(`
      ALTER TABLE user_profiles
        ADD COLUMN IF NOT EXISTS training_style VARCHAR(40) DEFAULT 'balanced',
        ADD COLUMN IF NOT EXISTS workout_environment VARCHAR(40) DEFAULT 'gym',
        ADD COLUMN IF NOT EXISTS session_duration_pref VARCHAR(40) DEFAULT 'standard',
        ADD COLUMN IF NOT EXISTS readiness_energy VARCHAR(40) DEFAULT 'normal',
        ADD COLUMN IF NOT EXISTS custom_split JSONB,
        ADD COLUMN IF NOT EXISTS weekly_feedback JSONB,
        ADD COLUMN IF NOT EXISTS current_sickness TEXT[] DEFAULT '{}'::TEXT[],
        ADD COLUMN IF NOT EXISTS food_preferences JSONB DEFAULT '{}'::jsonb
    `).catch(() => { });

    const existingRows = await this.prisma.$queryRawUnsafe<any[]>(
      `SELECT * FROM user_profiles WHERE user_id = $1::uuid LIMIT 1`,
      appUser.user_id,
    ).catch(() => []);
    const existingProf = existingRows?.[0] || ({} as any);
    const prevStyle = String(existingProf.training_style || 'balanced').toLowerCase().trim();
    const prevGoal = String(existingProf.goal || 'muscle_gain').toLowerCase().trim();

    const updateData: any = {};
    if (data.name) updateData.name = data.name;
    if (data.email) updateData.email = data.email;

    let updatedUser = appUser;
    if (Object.keys(updateData).length > 0) {
      updatedUser = await this.prisma.app_users.update({
        where: { user_id: appUser.user_id },
        data: updateData,
      });

      const memberUpdate: any = {};
      if (data.name) memberUpdate.name = data.name;
      if (data.email) memberUpdate.email = data.email;

      await this.prisma.gymMember.updateMany({
        where: { appUserId: appUser.user_id },
        data: memberUpdate,
      });
    }

    const clearCustomSplit =
      Object.prototype.hasOwnProperty.call(data, 'custom_split') && data.custom_split === null;
    let resolvedCustomSplit = data.custom_split ? normalizeWeeklySplit(data.custom_split) : null;
    if (data.apply_suggested_split) {
      resolvedCustomSplit = normalizeWeeklySplit(
        generateWeeklyScheduleForStyle({
          ...existingProf,
          ...(data.goal !== undefined ? { goal: data.goal } : {}),
          ...(data.training_style !== undefined ? { training_style: data.training_style } : {}),
          ...(data.fitness_level !== undefined ? { fitness_level: data.fitness_level } : {}),
          ...(data.injuries !== undefined ? { injuries: data.injuries } : {}),
        }),
      );
    }

    const mergedFoodPreferences =
      data.food_preferences && typeof data.food_preferences === 'object'
        ? {
            ...(typeof existingProf.food_preferences === 'object' && existingProf.food_preferences
              ? existingProf.food_preferences
              : {}),
            ...data.food_preferences,
          }
        : null;

    await this.prisma.$executeRawUnsafe(
      `INSERT INTO user_profiles (
         user_id, daily_budget, hydration_factors, restrictions, weekly_feedback,
         meals_today_override, current_sickness, age, sex, weight_kg, height_cm,
         body_fat_percentage, goal, fitness_level, training_style, workout_environment,
         session_duration_pref, readiness_energy, equipment_access, injuries, conditions,
         custom_split, food_preferences, disliked_foods, updated_at
       )
       VALUES ($1::uuid, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22::jsonb, COALESCE($24::jsonb, '{}'::jsonb), COALESCE($25::text[], '{}'::text[]), NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         daily_budget = COALESCE($2, user_profiles.daily_budget),
         hydration_factors = COALESCE($3, user_profiles.hydration_factors),
         restrictions = COALESCE($4, user_profiles.restrictions),
         weekly_feedback = COALESCE($5::jsonb, user_profiles.weekly_feedback),
         meals_today_override = COALESCE($6, user_profiles.meals_today_override),
         current_sickness = COALESCE($7, user_profiles.current_sickness),
         age = COALESCE($8, user_profiles.age),
         sex = COALESCE($9, user_profiles.sex),
         weight_kg = COALESCE($10, user_profiles.weight_kg),
         height_cm = COALESCE($11, user_profiles.height_cm),
         body_fat_percentage = COALESCE($12, user_profiles.body_fat_percentage),
         goal = COALESCE($13, user_profiles.goal),
         fitness_level = COALESCE($14, user_profiles.fitness_level),
         training_style = COALESCE($15, user_profiles.training_style),
         workout_environment = COALESCE($16, user_profiles.workout_environment),
         session_duration_pref = COALESCE($17, user_profiles.session_duration_pref),
         readiness_energy = COALESCE($18, user_profiles.readiness_energy),
         equipment_access = COALESCE($19, user_profiles.equipment_access),
         injuries = COALESCE($20, user_profiles.injuries),
         conditions = COALESCE($21, user_profiles.conditions),
         custom_split = CASE WHEN $23 THEN NULL ELSE COALESCE($22::jsonb, user_profiles.custom_split) END,
         food_preferences = COALESCE($24::jsonb, user_profiles.food_preferences),
         disliked_foods = COALESCE($25::text[], user_profiles.disliked_foods),
         updated_at = NOW()`,
      appUser.user_id,
      data.daily_budget !== undefined ? data.daily_budget : null,
      data.hydration_factors !== undefined ? data.hydration_factors : null,
      data.restrictions !== undefined ? data.restrictions : null,
      data.weekly_feedback ? JSON.stringify(data.weekly_feedback) : null,
      data.meals_today_override !== undefined ? (data.meals_today_override ? parseInt(data.meals_today_override, 10) : null) : null,
      data.current_sickness !== undefined ? data.current_sickness : null,
      data.age !== undefined && data.age !== '' ? parseInt(data.age, 10) : null,
      data.sex !== undefined ? data.sex : null,
      data.weight_kg !== undefined && data.weight_kg !== '' ? parseFloat(data.weight_kg) : null,
      data.height_cm !== undefined && data.height_cm !== '' ? parseFloat(data.height_cm) : null,
      data.body_fat_percentage !== undefined && data.body_fat_percentage !== '' ? parseFloat(data.body_fat_percentage) : null,
      data.goal !== undefined ? data.goal : null,
      data.fitness_level !== undefined ? (parseInt(data.fitness_level, 10) || 5) : null,
      data.training_style !== undefined ? data.training_style : null,
      data.workout_environment !== undefined ? data.workout_environment : null,
      data.session_duration_pref !== undefined ? data.session_duration_pref : null,
      data.readiness_energy !== undefined ? data.readiness_energy : null,
      data.equipment_access !== undefined ? data.equipment_access : null,
      data.injuries !== undefined ? data.injuries : null,
      data.conditions !== undefined ? data.conditions : null,
      resolvedCustomSplit ? JSON.stringify(resolvedCustomSplit) : null,
      clearCustomSplit,
      mergedFoodPreferences ? JSON.stringify(mergedFoodPreferences) : null,
      Array.isArray(data.disliked_foods) ? data.disliked_foods : null,
    );

    const updatedRows = await this.prisma.$queryRawUnsafe<any[]>(
      `SELECT * FROM user_profiles WHERE user_id = $1::uuid LIMIT 1`,
      appUser.user_id,
    ).catch(() => []);
    const updatedProf: any = updatedRows?.[0] || {};
    const newStyle = String(updatedProf.training_style || 'balanced').toLowerCase().trim();
    const newGoal = String(updatedProf.goal || 'muscle_gain').toLowerCase().trim();
    const styleChanged = data.training_style !== undefined && prevStyle !== newStyle;
    const goalChanged = data.goal !== undefined && prevGoal !== newGoal;
    const currentSplit =
      normalizeWeeklySplit(existingProf.custom_split) ||
      normalizeWeeklySplit(generateWeeklyScheduleForStyle(existingProf));
    const suggestedSplit = normalizeWeeklySplit(generateWeeklyScheduleForStyle(updatedProf));

    return {
      success: true,
      message: 'Profile updated successfully',
      styleChanged,
      goalChanged,
      prevStyle,
      newStyle,
      newGoal,
      currentSplit,
      suggestedSplit,
      foodPreferences: updatedProf.food_preferences || {},
      user: {
        id: updatedUser.user_id,
        name: updatedUser.name,
        email: updatedUser.email,
        phone: updatedUser.phone,
      },
    };
  }

  async updateBiometrics(contact: string, data: { weight?: number, height?: number, waist?: number, chest?: number, bodyFat?: number, goal?: string }) {
    const appUser = await this.prisma.app_users.findFirst({
      where: { OR: this.contactOrClauses(contact) },
    });

    if (!appUser) {
      throw new NotFoundException('User not found');
    }

    // Upsert user_profile
    const upsertedProfile = await this.prisma.user_profiles.upsert({
      where: { user_id: appUser.user_id },
      update: {
        weight_kg: data.weight,
        height_cm: data.height,
        waist_cm: data.waist,
        chest_cm: data.chest,
        body_fat_percentage: data.bodyFat,
        goal: data.goal,
        updated_at: new Date()
      },
      create: {
        user_id: appUser.user_id,
        weight_kg: data.weight,
        height_cm: data.height,
        waist_cm: data.waist,
        chest_cm: data.chest,
        body_fat_percentage: data.bodyFat,
        goal: data.goal || 'muscle_gain',
      }
    });

    return {
      message: 'Biometrics updated successfully',
      stats: {
        weight: upsertedProfile.weight_kg,
        height: upsertedProfile.height_cm,
        waist: upsertedProfile.waist_cm,
        chest: upsertedProfile.chest_cm,
        bodyFat: upsertedProfile.body_fat_percentage,
        goal: upsertedProfile.goal
      }
    };
  }

  async updateHydrationFactors(contact: string, factors: string[]) {
    const appUser = await this.prisma.app_users.findFirst({
      where: { OR: this.contactOrClauses(contact) },
    });

    if (!appUser) {
      throw new NotFoundException('User not found');
    }

    const upsertedProfile = await this.prisma.user_profiles.upsert({
      where: { user_id: appUser.user_id },
      update: {
        hydration_factors: factors || [],
        updated_at: new Date()
      },
      create: {
        user_id: appUser.user_id,
        hydration_factors: factors || [],
      }
    });

    return {
      message: 'Hydration factors updated successfully',
      hydration_factors: upsertedProfile.hydration_factors
    };
  }

  async logHydration(contact: string, amount_ml: number) {
    const appUser = await this.prisma.app_users.findFirst({
      where: { OR: this.contactOrClauses(contact) },
    });

    if (!appUser) {
      throw new NotFoundException('User not found');
    }

    await (this.prisma as any).hydration_logs.create({
      data: {
        user_id: appUser.user_id,
        amount_ml: amount_ml
      }
    });

    return { message: 'Hydration logged successfully' };
  }

  async updateWeeklySchedule(contact: string, schedule: any) {
    const clean = String(contact || '').trim();
    const altPhone = clean.startsWith('+251')
      ? '0' + clean.slice(4)
      : clean.startsWith('0')
        ? '+251' + clean.slice(1)
        : clean;
    const appUser = await this.prisma.app_users.findFirst({
      where: { OR: [{ phone: clean }, { phone: altPhone }, { email: { equals: clean, mode: 'insensitive' } }] },
    });

    if (!appUser) {
      throw new NotFoundException('User not found');
    }

    const rawSplit =
      schedule?.customSplit && typeof schedule.customSplit === 'object'
        ? schedule.customSplit
        : schedule || {};
    const normalized = normalizeWeeklySplit(rawSplit) || generateWeeklyScheduleForStyle({});

    const restDays: string[] = [];
    for (const day of DAYS_ORDER) {
      const parts = normalized[day];
      if (Array.isArray(parts) && (parts.includes('Rest') || parts.length === 0)) {
        restDays.push(day);
      }
    }
    const trainingDaysCount = 7 - restDays.length;

    await this.prisma.user_profiles.upsert({
      where: { user_id: appUser.user_id },
      update: {
        custom_split: normalized,
        rest_days: restDays,
        training_days: String(trainingDaysCount),
        updated_at: new Date(),
      },
      create: {
        user_id: appUser.user_id,
        custom_split: normalized,
        rest_days: restDays,
        training_days: String(trainingDaysCount),
      },
    });

    return {
      success: true,
      message: 'Schedule updated successfully',
      customSplit: normalized,
      trainingDays: trainingDaysCount,
      restDays,
      schedule: normalized,
    };
  }

  async compareWeeklySchedule(contact: string, style?: string, goal?: string) {
    const clean = String(contact || '').trim();
    const altPhone = clean.startsWith('+251')
      ? '0' + clean.slice(4)
      : clean.startsWith('0')
        ? '+251' + clean.slice(1)
        : clean;
    const appUser = await this.prisma.app_users.findFirst({
      where: { OR: [{ phone: clean }, { phone: altPhone }, { email: { equals: clean, mode: 'insensitive' } }] },
    });

    if (!appUser) {
      throw new NotFoundException('User not found');
    }

    const compareRows = await this.prisma.$queryRawUnsafe<any[]>(
      `SELECT * FROM user_profiles WHERE user_id = $1::uuid LIMIT 1`,
      appUser.user_id,
    ).catch(() => []);
    const profile: any = compareRows?.[0] || {};
    const targetStyle = String(style || profile.training_style || 'balanced').toLowerCase();
    const targetGoal = String(goal || profile.goal || 'muscle_gain').toLowerCase();

    const currentSplit =
      normalizeWeeklySplit(profile.custom_split) ||
      normalizeWeeklySplit(generateWeeklyScheduleForStyle(profile));
    const suggestedSplit = normalizeWeeklySplit(
      generateWeeklyScheduleForStyle({
        ...profile,
        training_style: targetStyle,
        goal: targetGoal,
      }),
    );

    return {
      success: true,
      orderedDays: DAYS_ORDER,
      style: targetStyle,
      goal: targetGoal,
      currentSplit,
      suggestedSplit,
    };
  }

  async updateBirthday(contact: string, dateOfBirth: string) {
    const appUser = await this.prisma.app_users.findFirst({
      where: { OR: this.contactOrClauses(contact) },
    });

    if (!appUser) {
      throw new NotFoundException('User not found');
    }

    // Optionally calculate accurate age if needed
    const dob = new Date(dateOfBirth);
    const ageDifMs = Date.now() - dob.getTime();
    const ageDate = new Date(ageDifMs);
    const calculatedAge = Math.abs(ageDate.getUTCFullYear() - 1970);

    await this.prisma.user_profiles.upsert({
      where: { user_id: appUser.user_id },
      update: {
        date_of_birth: dob,
        age: calculatedAge
      },
      create: {
        user_id: appUser.user_id,
        date_of_birth: dob,
        age: calculatedAge
      }
    });

    return { message: 'Birthday saved successfully', age: calculatedAge };
  }

  private async getChapaSecretConfig(): Promise<{ isLive: boolean; key: string }> {
    const modeSetting = await this.prisma.systemSetting.findUnique({ where: { key: 'CHAPA_MODE' } });
    const isLive = String(modeSetting?.value || '').replace(/"/g, '').trim().toLowerCase() === 'live';
    const rawKey = isLive ? process.env.CHAPA_LIVE_SECRET_KEY : process.env.CHAPA_SECRET_KEY;
    const key = (rawKey || '').replace(/"/g, '').trim();
    if (!key) {
      throw new InternalServerErrorException(
        isLive ? 'Chapa live key is not configured on the server' : 'Chapa test key is not configured on the server',
      );
    }
    return { isLive, key };
  }

  async initializeChapaPayment(billId: string, returnUrl: string, user?: any) {
    const bill = await this.prisma.memberBill.findUnique({
      where: { id: billId },
      include: {
        member: true,
      }
    });

    if (!bill) throw new NotFoundException('Bill not found');
    this.assertMemberRecordAccess(bill.member, user);
    if (bill.status === 'paid') throw new BadRequestException('This bill has already been paid');
    if (!Number.isFinite(Number(bill.amount)) || Number(bill.amount) <= 0) {
      throw new BadRequestException('Bill amount must be greater than zero');
    }

    const txRef = `tx-${bill.id.split('-')[0]}-${Date.now()}`;
    const CHAPA_URL = "https://api.chapa.co/v1/transaction/initialize";
    const { isLive, key: CHAPA_KEY } = await this.getChapaSecretConfig();

    const safeReturnUrl = sanitizeAppReturnUrl(returnUrl);
    const memberEmail = bill.member.email && bill.member.email.includes('@')
      ? bill.member.email.trim()
      : 'billing@haiil.pro.et';
    const cleanName = (bill.member.name || 'Haiil Member').trim();
    const parts = cleanName.split(/\s+/);

    const payload: any = {
      amount: (Math.round(Number(bill.amount) * 100) / 100).toString(),
      currency: "ETB",
      email: memberEmail,
      first_name: parts[0] || "Haiil",
      last_name: parts.slice(1).join(' ') || "Member",
      tx_ref: txRef,
      callback_url: `${process.env.BACKEND_PUBLIC_URL || 'http://localhost:4000'}/members/bills/chapa-webhook`,
      return_url: `${process.env.BACKEND_PUBLIC_URL || 'http://localhost:4000'}/members/bills/chapa-return?tx_ref=${txRef}&bill_id=${bill.id}&app_return_url=${encodeURIComponent(safeReturnUrl)}`,
      customization: {
        title: "Haiil Gym Bill",
        description: `Payment for ${bill.plan} plan at ${bill.gymName}`
      }
    };
    if (bill.member.phone) payload.phone_number = bill.member.phone;

    const response = await fetch(CHAPA_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${CHAPA_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data: any = await response.json().catch(() => ({}));
    if (!response.ok || !data?.data?.checkout_url) {
      console.error('Chapa init failed', data);
      throw new InternalServerErrorException(data?.message || 'Failed to initialize payment with Chapa');
    }

    return {
      checkout_url: data.data.checkout_url,
      tx_ref: txRef,
      bill_id: bill.id,
      mode: isLive ? 'live' : 'test',
    };
  }

  async verifyChapaPayment(txRef: string, billId?: string) {
    const CHAPA_URL = `https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(txRef)}`;
    const { key: CHAPA_KEY } = await this.getChapaSecretConfig();

    const response = await fetch(CHAPA_URL, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${CHAPA_KEY}`
      }
    });

    const data: any = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 404 || data?.status === 'failed') {
        return { status: 'pending', message: data?.message || 'Transaction not finalized yet' };
      }
      console.error('Chapa verify failed with non-200:', JSON.stringify(data));
      throw new InternalServerErrorException('Failed to verify payment with Chapa');
    }

    if (data.status === 'success' && data.data?.status === 'success') {
      let existingBill: any = null;
      if (billId) {
        existingBill = await this.prisma.memberBill.findUnique({
          where: { id: billId },
          include: { member: true }
        });
      }
      if (!existingBill && txRef.startsWith('tx-')) {
        const shortPrefix = txRef.split('-')[1];
        if (shortPrefix && shortPrefix.length >= 6) {
          existingBill = await this.prisma.memberBill.findFirst({
            where: { id: { startsWith: shortPrefix } },
            orderBy: { createdAt: 'desc' },
            include: { member: true }
          });
        }
      }

      if (!existingBill) {
        throw new NotFoundException('Bill not found for transaction');
      }

      const paidAmount = Number(data?.data?.amount ?? 0);
      const currency = String(data?.data?.currency || 'ETB').toUpperCase();
      if (currency !== 'ETB' || !Number.isFinite(paidAmount) || paidAmount + 1 < Number(existingBill.amount)) {
        return { status: 'failed', message: 'Paid amount or currency does not match bill total' };
      }

      if (existingBill.status === 'paid') {
        return { status: 'success', billId: existingBill.id, alreadyPaid: true };
      }

      const alreadyPaid = await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.memberBill.updateMany({
          where: { id: existingBill.id, status: { not: 'paid' } },
          data: { status: 'paid', paidAt: new Date() },
        });
        if (claimed.count === 0) return true;

        const newDueDate = this.calculateNewDueDate(existingBill.member?.dueDate, existingBill.duration || 1);
        await tx.gymMember.update({
          where: { id: existingBill.memberId },
          data: { status: 'active', dueDate: newDueDate }
        });
        return false;
      });

      return { status: 'success', billId: existingBill.id, alreadyPaid };
    }

    return { status: 'pending', chapaStatus: data?.data?.status || data?.status || 'pending' };
  }

  async handleChapaReturn(txRef: string, billId: string, appReturnUrl?: string) {
    try {
      // We call the existing verify function
      await this.verifyChapaPayment(txRef, billId);
    } catch (err) {
      // Even if verification failed, we show a return page so the user can go back to the app
      console.error('Chapa return verify error:', err.message);
    }

    // Default to the original deep link if none provided
    const targetUrl = sanitizeAppReturnUrl(appReturnUrl);

    // Return HTML success page
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Payment Successful</title>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; text-align: center; background-color: #f8fafc; padding: 40px 20px; margin: 0; }
          .card { background: white; max-width: 400px; margin: 0 auto; padding: 40px 30px; border-radius: 16px; box-shadow: 0 10px 25px rgba(0,0,0,0.05); }
          .icon { font-size: 64px; color: #10b981; margin-bottom: 20px; }
          h1 { color: #0f172a; font-size: 24px; margin-bottom: 10px; }
          p { color: #64748b; font-size: 15px; margin-bottom: 30px; line-height: 1.5; }
          .btn { background: #0f172a; color: white; text-decoration: none; padding: 14px 24px; border-radius: 99px; font-weight: 600; display: inline-block; transition: all 0.2s; }
          .btn:active { transform: scale(0.98); }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="icon">✓</div>
          <h1>Payment Received</h1>
          <p>Your gym membership has been successfully renewed. You can now return to the app.</p>
          <button onclick="returnToApp()" class="btn">Return to App</button>
        </div>
        <script>
          function returnToApp() {
            // If opened in a popup window, try to close it
            if (window.opener && !window.opener.closed) {
              window.close();
            }
            window.location.href = ${JSON.stringify(targetUrl)};
          }
          setTimeout(returnToApp, 3000);
        </script>
      </body>
      </html>
    `;
  }
  async checkInMember(contact?: string, memberId?: string, user?: any) {
    let member;
    if (memberId) {
      member = await this.prisma.gymMember.findUnique({ where: { id: memberId } });
    } else if (contact) {
      member = await this.prisma.gymMember.findFirst({
        where: { OR: this.contactOrClauses(contact) },
        orderBy: { joinDate: 'desc' }
      });
    }

    if (!member) throw new NotFoundException('Member not found');
    this.assertMemberRecordAccess(member, user);

    const appUserId = await this.resolveAppUserId(member);
    if (appUserId) {
      await this.updateUserStreak(appUserId, member.lastCheckIn, new Date(), member.gymId);
    }

    await this.prisma.gymMember.update({
      where: { id: member.id },
      data: { isCheckedIn: true, lastCheckIn: new Date() }
    });

    return { success: true, member };
  }

  async updateAvatarColor(contact: string, avatarColor: string) {
    const appUser = await this.prisma.app_users.findFirst({
      where: { OR: this.contactOrClauses(contact) },
    });

    if (!appUser) {
      throw new NotFoundException('User not found');
    }

    await this.prisma.user_profiles.upsert({
      where: { user_id: appUser.user_id },
      update: { avatar_color: avatarColor },
      create: { user_id: appUser.user_id, avatar_color: avatarColor }
    });

    return { success: true };
  }

  async getAttendanceLogs(contact: string) {
    const appUser = await this.prisma.app_users.findFirst({
      where: { OR: this.contactOrClauses(contact) }
    });

    if (!appUser) return [];

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const logs = await this.prisma.attendance_logs.findMany({
      where: {
        user_id: appUser.user_id,
        attended_date: { gte: thirtyDaysAgo }
      },
      select: { attended_date: true }
    });

    return logs.map(l => ({
      date: l.attended_date.toISOString().split('T')[0],
      attended: true
    }));
  }

  // ============================================================
  // CRON JOB: Check for expired subscriptions every day at midnight
  // ============================================================
  private readonly logger = new Logger(MembersService.name);

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async handleSubscriptionExpiry() {
    this.logger.log('Running subscription expiry check...');
    const now = new Date();

    // Find all active members whose dueDate has passed
    const expiredMembers = await this.prisma.gymMember.findMany({
      where: {
        status: 'active',
        dueDate: { lt: now, not: null }
      },
      include: { gym: true, appUser: true }
    });

    this.logger.log(`Found ${expiredMembers.length} expired member(s).`);

    for (const member of expiredMembers) {
      // Mark them as pending
      await this.prisma.gymMember.update({
        where: { id: member.id },
        data: { status: 'pending' }
      });

      // Create a new bill for them
      const plan = await this.prisma.gymPlan.findFirst({
        where: { gymId: member.gymId, name: member.plan }
      });

      const amount = plan ? plan.price * member.planDuration : 0;

      await this.prisma.memberBill.create({
        data: {
          memberId: member.id,
          gymId: member.gymId,
          appUserId: member.appUserId,
          amount,
          plan: member.plan,
          duration: member.planDuration,
          gymName: member.gym.gymName,
          status: 'pending',
          dueDate: new Date()
        }
      });

      // Send SMS via Afromessage
      if (member.phone) {
        await this.sendSmsViaAfromessage(
          member.phone,
          `Hi ${member.name}, your ${member.plan} subscription at ${member.gym.gymName} has expired. Please renew through the Haiil app to continue your gym access.`
        );
      }

      // Send Email via Resend
      if (member.email || member.appUser?.email) {
        const email = member.email || member.appUser?.email;
        try {
          await this.resend.emails.send({
            from: 'Haiil <onboarding@resend.dev>',
            to: email!,
            subject: `Your ${member.plan} subscription has expired - ${member.gym.gymName}`,
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 30px;">
                <h2 style="color: #0f172a;">Subscription Expired</h2>
                <p>Hi <strong>${member.name}</strong>,</p>
                <p>Your <strong>${member.plan}</strong> subscription at <strong>${member.gym.gymName}</strong> has expired.</p>
                <p>Please open the Haiil app and renew your membership to continue your gym access.</p>
                <p style="color: #64748b; font-size: 13px; margin-top: 30px;">— The Haiil Team</p>
              </div>
            `
          });
          this.logger.log(`Expiry email sent to ${email}`);
        } catch (err) {
          this.logger.error(`Failed to send expiry email to ${email}:`, err.message);
        }
      }

      this.logger.log(`Expired member ${member.name} (${member.phone}) notified and set to pending.`);
    }
  }

  @Cron('59 23 * * *')
  async handleDailyStreakCheck() {
    this.logger.log('Running daily streak tolerance and destruction check...');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dayName = today.toLocaleDateString('en-US', { weekday: 'long' });
    const currentMonthStr = `${today.getFullYear()}-${today.getMonth() + 1}`;

    // Get all user profiles that have a streak > 0
    const profiles = await this.prisma.user_profiles.findMany({
      where: { streak: { gt: 0 } }
    });

    for (const profile of profiles) {
      // If today is a rest day, their streak is safe
      const restDays = profile.rest_days || [];
      if (restDays.includes(dayName) || restDays.includes('Rest')) continue;

      // Check if they attended today
      const attendedToday = await this.prisma.attendance_logs.findFirst({
        where: { user_id: profile.user_id, attended_date: today }
      });

      if (!attendedToday) {
        // User missed a scheduled workout!
        let missedCount = profile.missed_days_this_month || 0;

        // Reset count if it's a new month
        if (profile.last_miss_month !== currentMonthStr) {
          missedCount = 0;
        }

        missedCount += 1;

        if (missedCount > 2) {
          // Tolerance exceeded! Destroy streak
          await this.prisma.user_profiles.update({
            where: { user_id: profile.user_id },
            data: {
              streak: 0,
              missed_days_this_month: 0,
              last_miss_month: currentMonthStr
            }
          });
          this.logger.log(`Streak destroyed for user ${profile.user_id} (Missed > 2 days)`);
        } else {
          // Spared by tolerance
          await this.prisma.user_profiles.update({
            where: { user_id: profile.user_id },
            data: {
              missed_days_this_month: missedCount,
              last_miss_month: currentMonthStr
            }
          });
          this.logger.log(`Streak spared for user ${profile.user_id} (Tolerance used: ${missedCount}/2)`);
        }
      }
    }
  }

  // Send SMS using Afromessage API
  private async sendSmsViaAfromessage(to: string, message: string) {
    const apiKey = process.env.AFROMESSAGE_API_KEY;
    let sender = process.env.AFROMESSAGE_SENDER || '';
    if (sender === 'Haiil') sender = '';
    if (!apiKey) {
      this.logger.warn('AFROMESSAGE_API_KEY not set, skipping SMS.');
      return;
    }

    try {
      const response = await fetch('https://api.afromessage.com/api/send', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: sender,
          to,
          message
        })
      });
      const data = await response.json();
      this.logger.log(`Afromessage SMS sent to ${to}: ${JSON.stringify(data)}`);
    } catch (err) {
      this.logger.error(`Failed to send SMS via Afromessage to ${to}:`, err.message);
    }
  }

  // ============================================================
  // ATTENDANCE: Toggle check-in and fetch logs
  // ============================================================
  /**
   * Gym OS manual check-in. Idempotent per Addis day — repeated clicks or a
   * prior Smart Door scan never create duplicate attendance rows.
   */
  async toggleCheckIn(memberId: string, user?: any) {
    const member = await this.prisma.gymMember.findUnique({
      where: { id: memberId },
      include: { gym: true },
    });
    if (!member) throw new NotFoundException('Member not found');
    this.assertGymOwnership(member.gymId, user);

    const check = await recordGymCheckIn(
      this.prisma, member.id, member.gymId, 'Manual Check-in',
    );

    if (!check.created) {
      return {
        memberId,
        isCheckedIn: true,
        alreadyCheckedIn: true,
        method: check.method,
        time: check.time,
      };
    }

    // Sync mobile attendance + streak once, on the first check-in of the day.
    const appUserId = await this.resolveAppUserId(member);
    if (appUserId) {
      await this.updateUserStreak(appUserId, member.lastCheckIn, new Date(), member.gymId);
    }

    return {
      memberId,
      isCheckedIn: true,
      alreadyCheckedIn: false,
      method: check.method,
      time: check.time,
      appUserUpdated: Boolean(appUserId),
    };
  }

  /**
   * Manual check-out from Gym OS. Only the live flag changes: today's check-in
   * row stays, so the member keeps the attendance day and the streak in the app.
   */
  async checkOutMember(memberId: string, user?: any) {
    const member = await this.prisma.gymMember.findUnique({ where: { id: memberId } });
    if (!member) throw new NotFoundException('Member not found');
    this.assertGymOwnership(member.gymId, user);

    const result = await recordGymCheckOut(
      this.prisma, member.id, member.gymId, 'Manual Check-out',
    );

    return {
      memberId,
      isCheckedIn: false,
      alreadyCheckedOut: result.reason === 'already-checked-out',
      noCheckIn: result.reason === 'no-check-in',
      time: result.time,
      checkInTime: result.checkInTime,
    };
  }

  /** The app account that receives attendance and streak. Direct link first. */
  private async resolveAppUserId(member: any): Promise<string | null> {
    if (member?.appUserId) return member.appUserId;
    const orConditions: any[] = [];
    if (member?.phone) orConditions.push({ phone: member.phone });
    if (member?.email) orConditions.push({ email: member.email });
    if (orConditions.length === 0) return null;
    const appUser = await this.prisma.app_users.findFirst({ where: { OR: orConditions } });
    return appUser?.user_id || null;
  }

  async getGymAttendanceLogs(gymId: string) {
    const gym = await this.prisma.gymAdmin.findUnique({ where: { id: gymId } });
    if (!gym) {
      throw new NotFoundException('Gym not found');
    }
    const targetGymId = gym.id;

    const { start, end } = addisDayRange(0);
    const logs = await this.prisma.gymAttendanceLog.findMany({
      where: { gymId: targetGymId, time: { gte: start, lt: end } },
      include: { member: { select: { name: true } } },
      orderBy: { time: 'desc' },
      take: 100
    });

    // One row per member per day: a QR scan and a manual click are the same
    // attendance event. The check-out time closes that single visit.
    const byMember = new Map<string, any>();
    for (const log of logs) {
      const entry = byMember.get(log.memberId) || {
        id: log.id,
        member: log.member.name,
        method: log.method,
        status: 'Success',
        time: null,
        checkOutTime: null,
      };
      if (log.status === 'Success') {
        if (!entry.time) {
          entry.time = log.time;
          entry.method = log.method;
          entry.id = log.id;
        }
        // Checked in again after a check-out: the member is inside again.
        entry.checkOutTime = null;
      } else if (log.status === CHECKOUT_STATUS) {
        entry.checkOutTime = log.time;
      }
      byMember.set(log.memberId, entry);
    }

    return Array.from(byMember.values())
      .filter((entry) => entry.time)
      .sort((a, b) => b.time.getTime() - a.time.getTime())
      .map((entry) => ({
        id: entry.id,
        member: entry.member,
        method: entry.method,
        status: 'Success',
        date: addisDateLabel(entry.time),
        time: addisTimeLabel(entry.time),
        checkOutTime: entry.checkOutTime ? addisTimeLabel(entry.checkOutTime) : null,
        checkedIn: !entry.checkOutTime,
      }));
  }

  async getGymMembersWithCheckIn(gymId: string) {
    let targetGymId = gymId;
    const gym = await this.prisma.gymAdmin.findUnique({ where: { id: gymId } });
    if (!gym) {
      const first = await this.prisma.gymAdmin.findFirst({ orderBy: { createdAt: 'asc' } });
      if (!first) throw new NotFoundException('No gyms found');
      targetGymId = first.id;
    }

    await resetStaleCheckIns(this.prisma);
    const { start, end } = addisDayRange(0);
    const todayLogs = await this.prisma.gymAttendanceLog.findMany({
      where: { gymId: targetGymId, time: { gte: start, lt: end } },
      select: { memberId: true, status: true, time: true },
      orderBy: { time: 'asc' },
    });
    // Newest row per member decides who is inside; a check-out keeps the time.
    const todayByMember = new Map<string, { checkedIn: boolean; checkOutTime: Date | null }>();
    for (const log of todayLogs) {
      const entry = todayByMember.get(log.memberId) || { checkedIn: false, checkOutTime: null };
      if (log.status === 'Success') {
        entry.checkedIn = true;
        entry.checkOutTime = null;
      } else if (log.status === CHECKOUT_STATUS) {
        entry.checkedIn = false;
        entry.checkOutTime = log.time;
      }
      todayByMember.set(log.memberId, entry);
    }
    const members = await this.prisma.gymMember.findMany({
      where: { gymId: targetGymId }
    });

    return members.map(m => ({
      id: m.id,
      name: m.name,
      phone: m.phone,
      plan: m.plan,
      status: (m.status === 'active' && m.dueDate && new Date(m.dueDate) < new Date())
        ? 'Expired'
        : m.status === 'active' ? 'Active' : m.status === 'frozen' ? 'Frozen' : 'Pending',
      isCheckedIn: Boolean(todayByMember.get(m.id)?.checkedIn),
      checkedIn: Boolean(todayByMember.get(m.id)?.checkedIn),
      checkedOutAt: todayByMember.get(m.id)?.checkOutTime
        ? addisTimeLabel(todayByMember.get(m.id)!.checkOutTime)
        : null,
      lastCheckIn: m.lastCheckIn
        ? (addisDateLabel(m.lastCheckIn) === addisDateStr()
            ? `Today · ${addisTimeLabel(m.lastCheckIn)}`
            : `${addisDateLabel(m.lastCheckIn)} · ${addisTimeLabel(m.lastCheckIn)}`)
        : '—'
    }));
  }

  // ============================================================
  // STREAK TRACKING & GAMIFICATION REWARD HELPER (Addis Ababa TZ)
  // ============================================================
  private async updateUserStreak(appUserId: string, lastCheckIn: Date | null, checkInDate: Date, gymId?: string | null) {
    if (!appUserId) return;

    const todayStr = this.getAddisDateStr(0, checkInDate);
    const yestStr = this.getAddisDateStr(-1, checkInDate);
    const today = new Date(`${todayStr}T00:00:00.000Z`);

    const existing = await this.prisma.attendance_logs.findFirst({
      where: { user_id: appUserId, attended_date: today },
    });

    if (!existing) {
      await this.prisma.attendance_logs.create({
        data: {
          user_id: appUserId,
          attended_date: today,
          status: 'attended',
        },
      });
    }

    // Recompute live consecutive streak across GymAttendanceLog, workout_logs, and attendance_logs
    const rows: Array<{ d: string }> = await this.prisma.$queryRaw`
      SELECT DISTINCT d FROM (
        SELECT TO_CHAR((wl.logged_at AT TIME ZONE 'Africa/Addis_Ababa')::date, 'YYYY-MM-DD') AS d
        FROM workout_logs wl WHERE wl.user_id = ${appUserId}
        UNION
        SELECT TO_CHAR((gal.time AT TIME ZONE 'Africa/Addis_Ababa')::date, 'YYYY-MM-DD') AS d
        FROM "GymAttendanceLog" gal
        JOIN "GymMember" gm ON gm.id = gal."memberId"
        WHERE gm."appUserId"::text = ${appUserId} AND gal.status = 'Success'
        UNION
        SELECT TO_CHAR(al.attended_date, 'YYYY-MM-DD') AS d
        FROM attendance_logs al WHERE al.user_id = ${appUserId}
      ) combined
      ORDER BY d DESC
      LIMIT 90
    `;
    const dateSet = new Set(rows.map(r => r.d).filter(Boolean));
    dateSet.add(todayStr);

    let newStreak = 0;
    let cursor = dateSet.has(todayStr) ? todayStr : yestStr;
    while (dateSet.has(cursor)) {
      newStreak += 1;
      const d = new Date(`${cursor}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() - 1);
      cursor = d.toISOString().split('T')[0];
    }

    await this.prisma.user_profiles.upsert({
      where: { user_id: appUserId },
      update: {
        streak: newStreak,
        ...(!existing ? { total_workouts: { increment: 1 } } : {}),
        updated_at: new Date(),
      },
      create: {
        user_id: appUserId,
        streak: newStreak,
        total_workouts: 1,
      },
    });

    // Auto-issue eligible GamificationRule rewards into RewardLog for Gym OS
    const member = !gymId
      ? await this.prisma.gymMember.findFirst({ where: { appUserId } })
      : null;
    const effectiveGymId = gymId || member?.gymId || null;

    const eligibleRules = await this.prisma.gamificationRule.findMany({
      where: {
        status: 'Active',
        targetDays: { lte: newStreak },
        ...(effectiveGymId ? { OR: [{ gymId: null }, { gymId: effectiveGymId }] } : { gymId: null }),
      },
    });
    for (const rule of eligibleRules) {
      const rewardGymId = effectiveGymId || rule.gymId;
      if (!rewardGymId) continue;
      const already = await this.prisma.rewardLog.findFirst({
        where: { userId: appUserId, ruleId: rule.id },
      });
      if (!already) {
        await this.prisma.rewardLog.create({
          data: {
            userId: appUserId,
            gymId: rewardGymId,
            ruleId: rule.id,
          },
        }).catch(() => { });
      }
    }
  }
}
