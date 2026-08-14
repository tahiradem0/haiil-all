import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class AffiliatesService {
  constructor(private readonly prisma: PrismaService) {}

  async registerAffiliate(appUserId: string) {
    const existing = await this.prisma.affiliate.findUnique({
      where: { appUserId }
    });
    if (existing) return { success: false, message: 'User is already an affiliate' };

    const referralCode = 'HAIIL-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    
    const affiliate = await this.prisma.affiliate.create({
      data: {
        appUserId,
        referralCode,
        status: 'Active'
      }
    });

    return { success: true, data: affiliate };
  }

  async getAffiliateDetails(appUserId: string) {
    return this.prisma.affiliate.findUnique({
      where: { appUserId },
      include: {
        conversions: true,
        commissions: true,
        withdrawals: true
      }
    });
  }

  // Admin Methods
  async getAllAffiliates() {
    return this.prisma.affiliate.findMany({
      include: {
        appUser: {
          select: { name: true, email: true, phone: true }
        }
      }
    });
  }

  async getCommissionRules() {
    return this.prisma.commissionRule.findMany();
  }

  async createCommissionRule(data: any) {
    return this.prisma.commissionRule.create({ data });
  }

  async updateAffiliateStatus(id: string, status: string) {
    return this.prisma.affiliate.update({
      where: { id },
      data: { status }
    });
  }
}
