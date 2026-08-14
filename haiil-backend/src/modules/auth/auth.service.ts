import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma.service';
import * as bcrypt from 'bcryptjs';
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

    const payload = { sub: admin.id, email: admin.email, hasPaid: admin.hasPaid };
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

    const payload = { sub: admin.id, email: admin.email, hasPaid: admin.hasPaid };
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

  async verifyPayment(adminId: string, txRef: string, tier?: string, price?: number) {
    const CHAPA_URL = `https://api.chapa.co/v1/transaction/verify/${txRef}`;
    const CHAPA_KEY = (process.env.CHAPA_SECRET_KEY || '').replace(/"/g, '');
    
    try {
      const response = await fetch(CHAPA_URL, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${CHAPA_KEY}`
        }
      });

      const data = await response.json();
      console.log('Chapa verification response for txRef', txRef, ':', JSON.stringify(data, null, 2));
      
      if (data.status === 'success') {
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
            currency: 'ETB',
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
      
      return { success: false, message: 'Payment verification failed' };
    } catch (error) {
      console.error('Chapa verification error:', error);
      return { success: false, message: 'Error communicating with payment gateway' };
    }
  }
}
