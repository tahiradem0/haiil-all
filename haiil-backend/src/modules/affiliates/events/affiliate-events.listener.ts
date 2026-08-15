import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../../../prisma.service';

@Injectable()
export class AffiliateEventsListener {
  private readonly logger = new Logger(AffiliateEventsListener.name);

  constructor(private readonly prisma: PrismaService) {}

  @OnEvent('order.completed')
  async handleOrderCompletedEvent(payload: { orderId: string; referralCode?: string; amount: number }) {
    this.logger.log(`Handling order.completed for order ${payload.orderId}`);
    
    if (!payload.referralCode) return; // No affiliate involved

    const affiliate = await this.prisma.affiliate.findUnique({
      where: { referralCode: payload.referralCode }
    });

    if (!affiliate || affiliate.status !== 'Active') return;

    // Check rules for marketplace. Assuming 10% for now.
    const rule = await this.prisma.commissionRule.findFirst({
      where: { targetType: 'marketplace_general', isActive: true }
    });

    const commissionAmount = rule 
      ? (rule.commissionType === 'percentage' ? (payload.amount * rule.commissionValue / 100) : rule.commissionValue)
      : payload.amount * 0.10; // Default 10% fallback

    await this.prisma.$transaction(async (tx) => {
      // Create Conversion
      const conversion = await tx.affiliateConversion.create({
        data: {
          affiliateId: affiliate.id,
          type: 'marketplace',
          entityId: payload.orderId,
          status: 'Validated'
        }
      });

      // Create Commission
      await tx.affiliateCommission.create({
        data: {
          affiliateId: affiliate.id,
          conversionId: conversion.id,
          amount: commissionAmount,
          status: 'Pending',
          ruleApplied: rule?.name || 'Default 10%'
        }
      });

      // Update Affiliate Totals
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

  @OnEvent('gym.registered')
  async handleGymRegisteredEvent(payload: { gymId: string; referralCode?: string }) {
    this.logger.log(`Handling gym.registered for gym ${payload.gymId}`);
    
    if (!payload.referralCode) return;

    const affiliate = await this.prisma.affiliate.findFirst({
      where: { 
        referralCode: {
          equals: payload.referralCode,
          mode: 'insensitive'
        }
      }
    });

    if (!affiliate || affiliate.status !== 'Active') return;

    // Check rules for gym_registration.
    const rule = await this.prisma.commissionRule.findFirst({
      where: { targetType: 'gym_registration', isActive: true }
    });

    const commissionAmount = rule ? rule.commissionValue : 500; // Default 500 fixed fallback

    await this.prisma.$transaction(async (tx) => {
      // Create Conversion
      const conversion = await tx.affiliateConversion.create({
        data: {
          affiliateId: affiliate.id,
          type: 'gym_registration',
          entityId: payload.gymId,
          status: 'Validated'
        }
      });

      // Create Commission
      await tx.affiliateCommission.create({
        data: {
          affiliateId: affiliate.id,
          conversionId: conversion.id,
          amount: commissionAmount,
          status: 'Pending',
          ruleApplied: rule?.name || 'Default 500 Fixed'
        }
      });

      // Update Affiliate Totals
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
}
