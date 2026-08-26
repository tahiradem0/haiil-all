"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AffiliatesService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma.service");
let AffiliatesService = class AffiliatesService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async registerAffiliate(appUserId) {
        const existing = await this.prisma.affiliate.findUnique({
            where: { appUserId }
        });
        if (existing)
            return { success: false, message: 'User is already an affiliate' };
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
    async getAffiliateDetails(appUserId) {
        return this.prisma.affiliate.findUnique({
            where: { appUserId },
            include: {
                conversions: true,
                commissions: true,
                withdrawals: true
            }
        });
    }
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
    async createCommissionRule(data) {
        return this.prisma.commissionRule.create({ data });
    }
    async updateCommissionRule(id, data) {
        return this.prisma.commissionRule.update({
            where: { id },
            data
        });
    }
    async updateAffiliateStatus(id, status) {
        return this.prisma.affiliate.update({
            where: { id },
            data: { status }
        });
    }
    async requestWithdrawal(appUserId, data) {
        const affiliate = await this.prisma.affiliate.findUnique({ where: { appUserId } });
        if (!affiliate)
            throw new Error('Affiliate not found');
        if (affiliate.pendingBalance < data.amount)
            throw new Error('Insufficient balance');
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
    async processWithdrawal(id, status) {
        const withdrawal = await this.prisma.affiliateWithdrawal.findUnique({ where: { id } });
        if (!withdrawal)
            throw new Error('Withdrawal not found');
        if (withdrawal.status !== 'Pending')
            throw new Error('Withdrawal already processed');
        if (status === 'Paid' || status === 'Approved') {
            const modeSetting = await this.prisma.systemSetting.findUnique({ where: { key: 'CHAPA_MODE' } });
            const isLive = modeSetting?.value === 'live';
            const CHAPA_SECRET_KEY = isLive ? process.env.CHAPA_LIVE_SECRET_KEY : process.env.CHAPA_SECRET_KEY;
            if (!CHAPA_SECRET_KEY) {
                throw new Error('Chapa secret key is not configured in backend.');
            }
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
                throw new common_1.BadRequestException(`Chapa payout failed: ${chapaData.message || 'Unknown error'}`);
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
        }
        else if (status === 'Rejected') {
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
    async getAllMaterials() {
        return this.prisma.affiliateMarketingMaterial.findMany({
            orderBy: { createdAt: 'desc' }
        });
    }
    async createMaterial(data) {
        return this.prisma.affiliateMarketingMaterial.create({ data });
    }
    async updateMaterial(id, data) {
        return this.prisma.affiliateMarketingMaterial.update({
            where: { id },
            data
        });
    }
    async deleteMaterial(id) {
        return this.prisma.affiliateMarketingMaterial.delete({
            where: { id }
        });
    }
};
exports.AffiliatesService = AffiliatesService;
exports.AffiliatesService = AffiliatesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AffiliatesService);
//# sourceMappingURL=affiliates.service.js.map