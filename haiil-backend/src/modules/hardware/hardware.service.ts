import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import * as crypto from 'crypto';

function getAddisDateStr(offsetDays = 0, baseDate = new Date()) {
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

function buildDailyToken(appUserId: string, dateStr = getAddisDateStr(0)) {
  const rawData = `${appUserId}:${dateStr}`;
  return crypto
    .createHmac('sha256', process.env.JWT_SECRET!)
    .update(rawData)
    .digest('hex')
    .substring(0, 10);
}

@Injectable()
export class HardwareService {
  private readonly logger = new Logger(HardwareService.name);
  
  // In-memory state for prototype manual unlock
  private manualUnlockState: Record<string, boolean> = {};

  constructor(private prisma: PrismaService) {}

  private isMemberActiveForDoor(member: any, todayDateStr: string) {
    if (!member || member.status !== 'active') return { ok: false, reason: `Membership is ${member?.status || 'inactive'}. Please renew.` };
    if (member.dueDate && getAddisDateStr(0, new Date(member.dueDate)) < todayDateStr) {
      return { ok: false, reason: 'Subscription expired.' };
    }
    const latestBill = member.bills?.[0];
    if (latestBill && latestBill.status !== 'paid' && getAddisDateStr(0, new Date(latestBill.dueDate)) < todayDateStr) {
      return { ok: false, reason: 'Overdue payment required.' };
    }
    return { ok: true };
  }

  private async resolveAppUserIdFromToken(gymId: string, tokenOrUserId: string): Promise<string> {
    const clean = String(tokenOrUserId || '').trim();
    if (clean.length === 10) {
      const todayStr = getAddisDateStr(0);
      const activeMembers = await this.prisma.gymMember.findMany({
        where: {
          ...(gymId ? { gymId } : {}),
        },
        select: { appUserId: true },
      });
      for (const m of activeMembers) {
        if (!m.appUserId) continue;
        if (buildDailyToken(m.appUserId, todayStr) === clean) {
          return m.appUserId;
        }
      }
    }
    return clean;
  }

  async getActiveUsers(gymId: string) {
    this.logger.log(`Fetching active users for gym ${gymId}`);
    const todayStr = getAddisDateStr(0);

    const members = await this.prisma.gymMember.findMany({
      where: {
        gymId,
        status: 'active',
      },
      include: {
        bills: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    const validMembers = members.filter(m => {
      if (!m.appUserId) return false;
      return this.isMemberActiveForDoor(m, todayStr).ok;
    });

    return validMembers.map(m => buildDailyToken(m.appUserId!, todayStr));
  }

  async validateQr(gymId: string, qrPayload: string) {
    const clean = String(qrPayload || '').trim();
    if (!clean) return { valid: false, authorized: false, message: 'Empty QR payload' };
    const masterKey = process.env.DEVICE_MASTER_KEY;
    if (masterKey && clean === masterKey) {
      return { valid: true, authorized: true, memberName: 'Master Override' };
    }
    const actualUserId = await this.resolveAppUserIdFromToken(gymId, clean);
    const member = await this.prisma.gymMember.findFirst({
      where: {
        appUserId: actualUserId,
        ...(gymId ? { gymId } : {}),
      },
      include: {
        bills: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    if (!member) {
      return { valid: false, authorized: false, message: 'No gym membership found for QR pass' };
    }
    const check = this.isMemberActiveForDoor(member, getAddisDateStr(0));
    if (!check.ok) {
      return { valid: false, authorized: false, message: check.reason };
    }
    return { valid: true, authorized: true, memberName: member.name, userId: member.appUserId };
  }

  private async syncDoorStreakAndGamification(appUserId: string, gymId: string) {
    if (!appUserId) return 0;
    const todayStr = getAddisDateStr(0);
    const yestStr = getAddisDateStr(-1);

    // Ensure attendance_logs row exists for today (Addis calendar day)
    const todayDateUtc = new Date(`${todayStr}T00:00:00.000Z`);
    const existingAtt = await this.prisma.attendance_logs.findFirst({
      where: { user_id: appUserId, attended_date: todayDateUtc },
    });
    if (!existingAtt) {
      await this.prisma.attendance_logs.create({
        data: { user_id: appUserId, attended_date: todayDateUtc, status: 'attended' },
      });
    }

    // Collect distinct active Addis dates from GymAttendanceLog, workout_logs, and attendance_logs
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

    let liveStreak = 0;
    let cursor = dateSet.has(todayStr) ? todayStr : yestStr;
    while (dateSet.has(cursor)) {
      liveStreak += 1;
      const base = new Date(`${cursor}T12:00:00Z`);
      base.setUTCDate(base.getUTCDate() - 1);
      cursor = base.toISOString().split('T')[0];
    }

    await this.prisma.user_profiles.upsert({
      where: { user_id: appUserId },
      update: {
        streak: liveStreak,
        ...(!existingAtt ? { total_workouts: { increment: 1 } } : {}),
        updated_at: new Date(),
      },
      create: {
        user_id: appUserId,
        streak: liveStreak,
        total_workouts: 1,
      },
    });

    // Auto-issue eligible GamificationRule rewards into RewardLog for Gym OS
    const eligibleRules = await this.prisma.gamificationRule.findMany({
      where: {
        status: 'Active',
        targetDays: { lte: liveStreak },
        OR: [{ gymId: null }, { gymId }],
      },
    });
    for (const rule of eligibleRules) {
      const exists = await this.prisma.rewardLog.findFirst({
        where: { userId: appUserId, ruleId: rule.id },
      });
      if (!exists) {
        await this.prisma.rewardLog.create({
          data: { userId: appUserId, gymId, ruleId: rule.id },
        });
      }
    }

    return liveStreak;
  }

  async logCheckIn(gymId: string, userId: string) {
    this.logger.log(`Hardware check-in for token/user ${userId} at gym ${gymId || 'auto-detect'}`);
    const todayStr = getAddisDateStr(0);
    const actualUserId = await this.resolveAppUserIdFromToken(gymId, userId);

    const member = await this.prisma.gymMember.findFirst({
      where: {
        appUserId: actualUserId,
        ...(gymId ? { gymId } : {}),
      },
      include: {
        gym: { select: { gymName: true, maxCapacity: true } },
        bills: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!member) {
      return { success: false, message: 'No gym membership found for this user' };
    }

    const check = this.isMemberActiveForDoor(member, todayStr);
    if (!check.ok) {
      const failStatus =
        member.status !== 'active'
          ? `Failed: ${member.status}`
          : check.reason?.includes('expired')
            ? 'Failed: Expired'
            : 'Failed: Unpaid';
      await this.prisma.gymAttendanceLog.create({
        data: { memberId: member.id, gymId: member.gymId, status: failStatus, method: 'Smart Door' },
      });
      return { success: false, message: check.reason };
    }

    await this.prisma.gymAttendanceLog.create({
      data: {
        memberId: member.id,
        gymId: member.gymId,
        status: 'Success',
        method: 'Smart Door',
      },
    });

    await this.prisma.gymMember.update({
      where: { id: member.id },
      data: { isCheckedIn: true, lastCheckIn: new Date() },
    });

    const streak = member.appUserId
      ? await this.syncDoorStreakAndGamification(member.appUserId, member.gymId)
      : 0;

    return {
      success: true,
      memberName: member.name,
      gymName: member.gym.gymName,
      streak,
    };
  }

  getDoorStatus(gymId: string) {
    if (this.manualUnlockState[gymId]) {
      // Auto-reset after returning
      this.manualUnlockState[gymId] = false;
      this.logger.log(`Door for gym ${gymId} manually unlocked via dashboard.`);
      return { status: 'UNLOCK' };
    }
    return { status: 'LOCKED' };
  }

  async triggerUnlock(gymId: string, actor?: { id?: string; role?: string }) {
    this.manualUnlockState[gymId] = true;

    try {
      await this.prisma.adminActionLog.create({
        data: {
          adminId: actor?.id || 'unknown',
          action: 'DOOR_UNLOCK',
          details: `Manual unlock requested for gym ${gymId}`,
        },
      });
    } catch (e) {
      this.logger.warn(`Failed to write door unlock audit log for ${gymId}`);
    }

    // Reset after 5 seconds if not picked up by ESP32
    setTimeout(() => {
      this.manualUnlockState[gymId] = false;
    }, 5000);
    
    return { success: true };
  }
}
