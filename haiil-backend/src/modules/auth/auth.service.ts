import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma.service';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  async signup(data: any) {
    const existing = await this.prisma.gymAdmin.findUnique({
      where: { email: data.email },
    });

    if (existing) {
      throw new ConflictException('Email already in use');
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);
    const admin = await this.prisma.gymAdmin.create({
      data: {
        gymName: data.gymName,
        email: data.email,
        phone: data.phone,
        address: data.address,
        password: hashedPassword,
        hasPaid: false,
        referralCode: data.referralCode,
      },
    });

    const payload = {
      sub: admin.id,
      email: admin.email,
      hasPaid: admin.hasPaid,
      role: 'gym_admin',
      gymId: admin.id,
    };
    return {
      access_token: this.jwtService.sign(payload),
      admin: {
        id: admin.id,
        gymName: admin.gymName,
        email: admin.email,
        hasPaid: admin.hasPaid
      }
    };
  }

  async login(data: any) {
    const admin = await this.prisma.gymAdmin.findUnique({
      where: { email: data.email },
    });

    if (!admin) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isMatch = await bcrypt.compare(data.password, admin.password);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload = {
      sub: admin.id,
      email: admin.email,
      hasPaid: admin.hasPaid,
      role: 'gym_admin',
      gymId: admin.id,
    };
    return {
      access_token: this.jwtService.sign(payload),
      admin: {
        id: admin.id,
        gymName: admin.gymName,
        email: admin.email,
        hasPaid: admin.hasPaid
      }
    };
  }

  async affiliateSignup(data: any) {
    const existingUser = await this.prisma.app_users.findUnique({
      where: { email: data.email },
    });

    if (existingUser) {
      throw new ConflictException('Email already in use');
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);
    const user = await this.prisma.app_users.create({
      data: {
        name: `${data.firstName} ${data.lastName}`,
        email: data.email,
        phone: data.phone,
        password_hash: hashedPassword,
      },
    });

    const referralCode = 'HAIIL-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    const affiliate = await this.prisma.affiliate.create({
      data: {
        appUserId: user.user_id,
        referralCode,
        status: 'Active'
      }
    });

    const payload = { sub: user.user_id, email: user.email, role: 'affiliate' };
    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.user_id,
        name: user.name,
        email: user.email,
      },
      affiliate
    };
  }

  async affiliateLogin(data: any) {
    const user = await this.prisma.app_users.findUnique({
      where: { email: data.email },
      include: { affiliate: true }
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isMatch = await bcrypt.compare(data.password, user.password_hash);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.affiliate) {
      throw new UnauthorizedException('User is not registered as an affiliate');
    }

    const payload = { sub: user.user_id, email: user.email, role: 'affiliate' };
    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.user_id,
        name: user.name,
        email: user.email,
      },
      affiliate: user.affiliate
    };
  }

  async markPaid(adminId: string, tier?: string, price?: number) {
    const existing = await this.prisma.gymAdmin.findUnique({
      where: { id: adminId },
    });

    if (!existing) {
      throw new UnauthorizedException(
        'Admin account not found. Please log out and sign in again.',
      );
    }

    const now = new Date();
    const updateData: any = { hasPaid: true, subscriptionPaidAt: now };
    if (tier) updateData.subscriptionTier = tier;
    if (price !== undefined) updateData.subscriptionPrice = price;

    const admin = await this.prisma.gymAdmin.update({
      where: { id: adminId },
      data: updateData,
    });

    // Create a transaction record for invoices
    await this.prisma.gymTransaction.create({
      data: {
        gymId: adminId,
        amount: price || admin.subscriptionPrice || 0,
        currency: 'USD',
        type: 'subscription',
        status: 'completed',
      }
    });

    this.eventEmitter.emit('gym.registered', {
      gymId: adminId,
      referralCode: admin.referralCode
    });

    return { success: true, hasPaid: admin.hasPaid };
  }

  private resolvePlanCatalog(rawTier?: string) {
    const normalized = String(rawTier || 'Basic').trim().toLowerCase();
    const catalog: Record<string, { tier: string; etb: number; usd: number }> = {
      basic: {
        tier: 'Basic',
        etb: Number(process.env.PLAN_BASIC_ETB || 4500),
        usd: Number(process.env.PLAN_BASIC_USD || 25),
      },
      advanced: {
        tier: 'Advanced',
        etb: Number(process.env.PLAN_ADVANCED_ETB || 9540),
        usd: Number(process.env.PLAN_ADVANCED_USD || 52),
      },
      premium: {
        tier: 'Premium',
        etb: Number(process.env.PLAN_PREMIUM_ETB || 11540),
        usd: Number(process.env.PLAN_PREMIUM_USD || 64.1),
      },
    };
    const entry = catalog[normalized] || catalog.basic;
    return {
      ...entry,
      etbWithVat: Math.round(entry.etb * 1.15),
      usdWithVat: Number((entry.usd * 1.15).toFixed(2)),
    };
  }

  private async getChapaSecretKey(): Promise<{ isLive: boolean; key: string }> {
    const modeSetting = await this.prisma.systemSetting.findUnique({ where: { key: 'CHAPA_MODE' } });
    const isLive = String(modeSetting?.value || '').replace(/"/g, '').trim().toLowerCase() === 'live';
    const rawKey = isLive ? process.env.CHAPA_LIVE_SECRET_KEY : process.env.CHAPA_SECRET_KEY;
    return { isLive, key: (rawKey || '').replace(/"/g, '').trim() };
  }

  private sanitizeGymOsReturnUrl(candidate?: string): string {
    const fallback = `${(process.env.FRONTEND_URL_GYM_OS || 'https://haiil.pro.et/gym-os').replace(/\/+$/, '')}/payment-success`;
    if (!candidate) return fallback;
    try {
      const parsed = new URL(candidate);
      const allowedHosts = new Set(['haiil.pro.et', 'www.haiil.pro.et', 'haiil-gym-os.vercel.app', 'localhost', '127.0.0.1']);
      if (allowedHosts.has(parsed.hostname)) {
        return parsed.toString();
      }
    } catch {
      // Ignore malformed URLs and use canonical fallback
    }
    return fallback;
  }

  async initChapaPayment(adminId: string, tier?: string, returnUrl?: string) {
    const admin = await this.prisma.gymAdmin.findUnique({ where: { id: adminId } });
    if (!admin) throw new UnauthorizedException('Admin account not found.');

    const plan = this.resolvePlanCatalog(tier || admin.subscriptionTier || 'Basic');
    const { key: chapaKey, isLive } = await this.getChapaSecretKey();
    if (!chapaKey) {
      throw new BadRequestException('Chapa payment gateway is not configured.');
    }

    const txRef = `g-${admin.id.slice(0, 8)}-${crypto.randomBytes(6).toString('hex')}`;
    const baseReturn = this.sanitizeGymOsReturnUrl(returnUrl);
    const sep = baseReturn.includes('?') ? '&' : '?';
    const finalReturnUrl = `${baseReturn}${sep}tx_ref=${encodeURIComponent(txRef)}`;

    await this.prisma.systemSetting.upsert({
      where: { key: `SUB_INTENT:${txRef}` },
      update: { value: JSON.stringify({ adminId: admin.id, tier: plan.tier, expectedEtb: plan.etb, expectedWithVat: plan.etbWithVat }) },
      create: {
        key: `SUB_INTENT:${txRef}`,
        value: JSON.stringify({ adminId: admin.id, tier: plan.tier, expectedEtb: plan.etb, expectedWithVat: plan.etbWithVat }),
      },
    });

    const parts = (admin.gymName || 'Gym Manager').trim().split(/\s+/);
    const firstName = parts[0] || 'Gym';
    const lastName = parts.slice(1).join(' ') || 'Admin';

    const res = await fetch('https://api.chapa.co/v1/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${chapaKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: String(plan.etbWithVat),
        currency: 'ETB',
        email: admin.email || 'manager@haiil.pro.et',
        first_name: firstName,
        last_name: lastName,
        tx_ref: txRef,
        return_url: finalReturnUrl,
        customization: {
          title: 'Haiil OS',
          description: `${plan.tier} Plan Subscription`,
        },
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.data?.checkout_url) {
      await this.prisma.systemSetting.deleteMany({ where: { key: `SUB_INTENT:${txRef}` } }).catch(() => {});
      throw new BadRequestException(data?.message || 'Failed to initialize Chapa payment.');
    }

    return {
      success: true,
      tx_ref: txRef,
      checkout_url: data.data.checkout_url,
      tier: plan.tier,
      amount: plan.etbWithVat,
      mode: isLive ? 'live' : 'test',
    };
  }

  async verifyPayment(adminId: string, txRef: string, tier?: string, _price?: number) {
    if (!txRef || !String(txRef).trim()) {
      return { success: false, message: 'Transaction reference is required.' };
    }
    const cleanRef = String(txRef).trim();

    // Prevent reusing the same transaction reference twice or across gyms.
    const alreadyRedeemed = await this.prisma.systemSetting.findUnique({ where: { key: `SUB_PAID:${cleanRef}` } });
    if (alreadyRedeemed) {
      if (alreadyRedeemed.value === adminId) {
        return { success: true, hasPaid: true, alreadyVerified: true };
      }
      throw new ForbiddenException('Transaction reference has already been used.');
    }

    const intentRow = await this.prisma.systemSetting.findUnique({ where: { key: `SUB_INTENT:${cleanRef}` } });
    let resolvedTier = tier || 'Basic';
    if (intentRow?.value) {
      try {
        const intent = JSON.parse(intentRow.value);
        if (intent.adminId && intent.adminId !== adminId) {
          throw new ForbiddenException('Transaction belongs to another gym account.');
        }
        if (intent.tier) resolvedTier = intent.tier;
      } catch (e) {
        if (e instanceof ForbiddenException) throw e;
      }
    }

    const plan = this.resolvePlanCatalog(resolvedTier);
    const { key: CHAPA_KEY } = await this.getChapaSecretKey();
    if (!CHAPA_KEY) {
      return { success: false, message: 'Chapa gateway key is missing on server.' };
    }

    try {
      let data: any = null;
      let httpStatus = 0;

      for (let attempt = 0; attempt < 2; attempt++) {
        const response = await fetch(`https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(cleanRef)}`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${CHAPA_KEY}` },
        });
        httpStatus = response.status;
        data = await response.json().catch(() => ({}));

        const txStatus = String(data?.data?.status || data?.status || '').toLowerCase();
        if (txStatus === 'success') break;
        if (attempt === 0 && (txStatus === 'pending' || httpStatus === 404)) {
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        break;
      }

      if (data?.status === 'success' || data?.data?.status === 'success') {
        const paidAmount = Number(data?.data?.amount ?? data?.amount ?? 0);
        if (!Number.isFinite(paidAmount) || paidAmount + 1 < plan.etbWithVat) {
          return {
            success: false,
            message: 'Payment amount does not match the selected plan.',
          };
        }

        const admin = await this.prisma.$transaction(async (tx) => {
          const dupCheck = await tx.systemSetting.findUnique({ where: { key: `SUB_PAID:${cleanRef}` } });
          if (dupCheck) return null;

          await tx.systemSetting.create({ data: { key: `SUB_PAID:${cleanRef}`, value: adminId } });
          await tx.systemSetting.deleteMany({ where: { key: `SUB_INTENT:${cleanRef}` } });

          const updated = await tx.gymAdmin.update({
            where: { id: adminId },
            data: {
              hasPaid: true,
              subscriptionPaidAt: new Date(),
              subscriptionTier: plan.tier,
              subscriptionPrice: plan.etb,
            },
          });

          await tx.gymTransaction.create({
            data: {
              gymId: adminId,
              amount: plan.etb,
              currency: 'ETB',
              type: 'subscription',
              status: 'completed',
            },
          });

          return updated;
        });

        if (!admin) {
          return { success: true, hasPaid: true, alreadyVerified: true };
        }

        this.eventEmitter.emit('gym.registered', {
          gymId: adminId,
          referralCode: admin.referralCode,
        });

        return { success: true, hasPaid: admin.hasPaid, tier: plan.tier };
      }

      console.warn('Chapa verify non-success:', {
        txRef: cleanRef,
        status: data?.status,
        txStatus: data?.data?.status,
        message: data?.message,
      });
      return {
        success: false,
        message: data?.message || 'Payment verification failed',
        gatewayStatus: data?.data?.status || data?.status || null,
      };
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      console.error('Chapa verification error:', error);
      return { success: false, message: 'Error communicating with payment gateway' };
    }
  }

  async verifyPaypalPayment(adminId: string, orderId: string, tier?: string) {
    if (!orderId || !String(orderId).trim()) {
      throw new BadRequestException('PayPal order ID is required.');
    }
    const cleanOrderId = String(orderId).trim();

    const alreadyRedeemed = await this.prisma.systemSetting.findUnique({ where: { key: `PAYPAL_PAID:${cleanOrderId}` } });
    if (alreadyRedeemed) {
      if (alreadyRedeemed.value === adminId) {
        return { success: true, hasPaid: true, alreadyVerified: true };
      }
      throw new ForbiddenException('PayPal order has already been redeemed.');
    }

    const clientId = (process.env.PAYPAL_CLIENT_ID || '').trim();
    const clientSecret = (process.env.PAYPAL_SECRET || process.env.PAYPAL_CLIENT_SECRET || '').trim();
    if (!clientId || !clientSecret) {
      throw new BadRequestException('PayPal server verification credentials are not configured.');
    }

    const paypalBase = process.env.PAYPAL_MODE === 'live'
      ? 'https://api-m.paypal.com'
      : 'https://api-m.sandbox.paypal.com';

    const tokenRes = await fetch(`${paypalBase}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    });
    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      return { success: false, message: 'Could not authenticate with PayPal.' };
    }

    const orderRes = await fetch(`${paypalBase}/v2/checkout/orders/${encodeURIComponent(cleanOrderId)}`, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const orderData = await orderRes.json().catch(() => ({}));
    if (!orderRes.ok || orderData.status !== 'COMPLETED') {
      return { success: false, message: 'PayPal order is not completed.' };
    }

    const plan = this.resolvePlanCatalog(tier || 'Basic');
    const capturedUsd = Number(
      orderData?.purchase_units?.[0]?.payments?.captures?.[0]?.amount?.value ??
      orderData?.purchase_units?.[0]?.amount?.value ??
      0
    );
    if (!Number.isFinite(capturedUsd) || capturedUsd + 0.5 < plan.usdWithVat) {
      return { success: false, message: 'Captured PayPal amount does not match selected plan.' };
    }

    const admin = await this.prisma.$transaction(async (tx) => {
      const dup = await tx.systemSetting.findUnique({ where: { key: `PAYPAL_PAID:${cleanOrderId}` } });
      if (dup) return null;

      await tx.systemSetting.create({ data: { key: `PAYPAL_PAID:${cleanOrderId}`, value: adminId } });

      const updated = await tx.gymAdmin.update({
        where: { id: adminId },
        data: {
          hasPaid: true,
          subscriptionPaidAt: new Date(),
          subscriptionTier: plan.tier,
          subscriptionPrice: plan.etb,
        },
      });

      await tx.gymTransaction.create({
        data: {
          gymId: adminId,
          amount: capturedUsd,
          currency: 'USD',
          type: 'subscription',
          status: 'completed',
        },
      });

      return updated;
    });

    if (!admin) return { success: true, hasPaid: true, alreadyVerified: true };

    this.eventEmitter.emit('gym.registered', {
      gymId: adminId,
      referralCode: admin.referralCode,
    });

    return { success: true, hasPaid: admin.hasPaid, tier: plan.tier };
  }
}
