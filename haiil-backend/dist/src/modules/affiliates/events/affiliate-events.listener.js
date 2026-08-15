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
var AffiliateEventsListener_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AffiliateEventsListener = void 0;
const common_1 = require("@nestjs/common");
const event_emitter_1 = require("@nestjs/event-emitter");
const prisma_service_1 = require("../../../prisma.service");
let AffiliateEventsListener = AffiliateEventsListener_1 = class AffiliateEventsListener {
    prisma;
    logger = new common_1.Logger(AffiliateEventsListener_1.name);
    constructor(prisma) {
        this.prisma = prisma;
    }
    async handleOrderCompletedEvent(payload) {
        this.logger.log(`Handling order.completed for order ${payload.orderId}`);
        if (!payload.referralCode)
            return;
        const affiliate = await this.prisma.affiliate.findUnique({
            where: { referralCode: payload.referralCode }
        });
        if (!affiliate || affiliate.status !== 'Active')
            return;
        const rule = await this.prisma.commissionRule.findFirst({
            where: { targetType: 'marketplace_general', isActive: true }
        });
        const commissionAmount = rule
            ? (rule.commissionType === 'percentage' ? (payload.amount * rule.commissionValue / 100) : rule.commissionValue)
            : payload.amount * 0.10;
        await this.prisma.$transaction(async (tx) => {
            const conversion = await tx.affiliateConversion.create({
                data: {
                    affiliateId: affiliate.id,
                    type: 'marketplace',
                    entityId: payload.orderId,
                    status: 'Validated'
                }
            });
            await tx.affiliateCommission.create({
                data: {
                    affiliateId: affiliate.id,
                    conversionId: conversion.id,
                    amount: commissionAmount,
                    status: 'Pending',
                    ruleApplied: rule?.name || 'Default 10%'
                }
            });
            await tx.affiliate.update({
                where: { id: affiliate.id },
                data: {
                    totalConversions: { increment: 1 },
                    totalEarnings: { increment: commissionAmount },
                    pendingBalance: { increment: commissionAmount }
                }
            });
        });
    }
    async handleGymRegisteredEvent(payload) {
        this.logger.log(`Handling gym.registered for gym ${payload.gymId}`);
        if (!payload.referralCode)
            return;
        const affiliate = await this.prisma.affiliate.findFirst({
            where: {
                referralCode: {
                    equals: payload.referralCode,
                    mode: 'insensitive'
                }
            }
        });
        if (!affiliate || affiliate.status !== 'Active')
            return;
        const rule = await this.prisma.commissionRule.findFirst({
            where: { targetType: 'gym_registration', isActive: true }
        });
        const commissionAmount = rule ? rule.commissionValue : 500;
        await this.prisma.$transaction(async (tx) => {
            const conversion = await tx.affiliateConversion.create({
                data: {
                    affiliateId: affiliate.id,
                    type: 'gym_registration',
                    entityId: payload.gymId,
                    status: 'Validated'
                }
            });
            await tx.affiliateCommission.create({
                data: {
                    affiliateId: affiliate.id,
                    conversionId: conversion.id,
                    amount: commissionAmount,
                    status: 'Pending',
                    ruleApplied: rule?.name || 'Default 500 Fixed'
                }
            });
            await tx.affiliate.update({
                where: { id: affiliate.id },
                data: {
                    totalConversions: { increment: 1 },
                    totalEarnings: { increment: commissionAmount },
                    pendingBalance: { increment: commissionAmount }
                }
            });
        });
    }
};
exports.AffiliateEventsListener = AffiliateEventsListener;
__decorate([
    (0, event_emitter_1.OnEvent)('order.completed'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AffiliateEventsListener.prototype, "handleOrderCompletedEvent", null);
__decorate([
    (0, event_emitter_1.OnEvent)('gym.registered'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AffiliateEventsListener.prototype, "handleGymRegisteredEvent", null);
exports.AffiliateEventsListener = AffiliateEventsListener = AffiliateEventsListener_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AffiliateEventsListener);
//# sourceMappingURL=affiliate-events.listener.js.map