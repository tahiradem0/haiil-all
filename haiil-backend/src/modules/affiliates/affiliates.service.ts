import { Injectable, BadRequestException } from '@nestjs/common';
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
        },
        withdrawals: {
          orderBy: { requestedAt: 'desc' },
          take: 1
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

  async updateCommissionRule(id: string, data: any) {
    return this.prisma.commissionRule.update({
      where: { id },
      data
    });
  }

  async updateAffiliateStatus(id: string, status: string) {
    return this.prisma.affiliate.update({
      where: { id },
      data: { status }
    });
  }

  async requestWithdrawal(appUserId: string, data: { amount: number, method: string, accountInfo: string }) {
    const affiliate = await this.prisma.affiliate.findUnique({ where: { appUserId } });
    if (!affiliate) throw new Error('Affiliate not found');
    if (affiliate.pendingBalance < data.amount) throw new Error('Insufficient balance');

    const [updatedAffiliate, withdrawal] = await this.prisma.$transaction([
      this.prisma.affiliate.update({
        where: { id: affiliate.id },
        data: { pendingBalance: { decrement: data.amount } }
      }),
      this.prisma.affiliateWithdrawal.create({
        data: {
          affiliateId: affiliate.id,
          amount: data.amount,
          method: data.method,
          accountInfo: data.accountInfo
        }
      })
    ]);
    return withdrawal;
  }

  async getAllWithdrawals() {
    return this.prisma.affiliateWithdrawal.findMany({
      include: {
        affiliate: {
          include: { appUser: { select: { name: true, email: true, phone: true } } }
        }
      },
      orderBy: { requestedAt: 'desc' }
    });
  }

  async processWithdrawal(id: string, status: string) {
    const withdrawal = await this.prisma.affiliateWithdrawal.findUnique({ where: { id } });
    if (!withdrawal) throw new Error('Withdrawal not found');
    if (withdrawal.status !== 'Pending') throw new Error('Withdrawal already processed');

    if (status === 'Paid' || status === 'Approved') {
      const modeSetting = await this.prisma.systemSetting.findUnique({ where: { key: 'CHAPA_MODE' } });
      const isLive = String(modeSetting?.value || '').replace(/"/g, '').trim().toLowerCase() === 'live';
      const CHAPA_SECRET_KEY = ((isLive ? process.env.CHAPA_LIVE_SECRET_KEY : process.env.CHAPA_SECRET_KEY) || '').replace(/"/g, '').trim();
      if (!CHAPA_SECRET_KEY) {
        throw new Error('Chapa secret key is not configured in backend.');
      }

      // Parse account info which is stored as "Name - Number"
      const parts = withdrawal.accountInfo.split(' - ');
      const accountName = parts[0]?.trim();
      const accountNumber = parts.length > 1 ? parts[1]?.trim() : accountName;
      
      const referenceId = `payout-${withdrawal.id.substring(0, 10)}-${Date.now()}`;

      const payload = {
        account_name: accountName,
        account_number: accountNumber,
        amount: withdrawal.amount,
        currency: 'ETB',
        reference: referenceId,
        bank_code: withdrawal.method
      };

      const chapaRes = await fetch('https://api.chapa.co/v1/transfers', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${CHAPA_SECRET_KEY.replace(/"/g, '')}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      const chapaData = await chapaRes.json();
      
      if (!chapaRes.ok || chapaData.status !== 'success') {
        console.error('Chapa transfer failed:', chapaData);
        throw new BadRequestException(`Chapa payout failed: ${chapaData.message || 'Unknown error'}`);
      }

      const [updatedWithdrawal] = await this.prisma.$transaction([
        this.prisma.affiliateWithdrawal.update({
          where: { id },
          data: { status: 'Paid', processedAt: new Date() }
        }),
        this.prisma.affiliate.update({
          where: { id: withdrawal.affiliateId },
          data: { paidAmount: { increment: withdrawal.amount } }
        })
      ]);
      return updatedWithdrawal;
    } else if (status === 'Rejected') {
      const [updatedWithdrawal] = await this.prisma.$transaction([
        this.prisma.affiliateWithdrawal.update({
          where: { id },
          data: { status: 'Rejected', processedAt: new Date() }
        }),
        this.prisma.affiliate.update({
          where: { id: withdrawal.affiliateId },
          data: { pendingBalance: { increment: withdrawal.amount } }
        })
      ]);
      return updatedWithdrawal;
    }
  }

  // Marketing Materials Methods
  async getAllMaterials() {
    return this.prisma.affiliateMarketingMaterial.findMany({
      orderBy: { createdAt: 'desc' }
    });
  }

  async createMaterial(data: { title: string, url: string, type: string, description?: string }) {
    return this.prisma.affiliateMarketingMaterial.create({ data });
  }

  async updateMaterial(id: string, data: any) {
    return this.prisma.affiliateMarketingMaterial.update({
      where: { id },
      data
    });
  }

  async deleteMaterial(id: string) {
    return this.prisma.affiliateMarketingMaterial.delete({
      where: { id }
    });
  }
}
