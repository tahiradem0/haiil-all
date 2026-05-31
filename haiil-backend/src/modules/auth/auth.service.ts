import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma.service';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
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

  async markPaid(adminId: string) {
    const existing = await this.prisma.gymAdmin.findUnique({
      where: { id: adminId },
    });

    if (!existing) {
      throw new UnauthorizedException(
        'Admin account not found. Please log out and sign in again.',
      );
    }

    const admin = await this.prisma.gymAdmin.update({
      where: { id: adminId },
      data: { hasPaid: true },
    });
    return { success: true, hasPaid: admin.hasPaid };
  }
}
