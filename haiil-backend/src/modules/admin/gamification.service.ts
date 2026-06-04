import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class GamificationService {
  constructor(private readonly prisma: PrismaService) {}

  async getRules() {
    return this.prisma.gamificationRule.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        gym: { select: { gymName: true, address: true } }
      }
    });
  }

  async getRule(id: string) {
    return this.prisma.gamificationRule.findUnique({ where: { id } });
  }

  async createRule(title: string, targetDays: number, reward: string, gymId?: string) {
    return this.prisma.gamificationRule.create({
      data: {
        title,
        targetDays,
        reward,
        ...(gymId ? { gymId } : {}),
      }
    });
  }

  async updateRule(id: string, updates: any) {
    return this.prisma.gamificationRule.update({
      where: { id },
      data: updates
    });
  }

  async deleteRule(id: string) {
    return this.prisma.gamificationRule.delete({ where: { id } });
  }

  async getRewardLogs() {
    return this.prisma.rewardLog.findMany({
      orderBy: { issuedAt: 'desc' },
      include: {
        user: { select: { name: true, phone: true, email: true } },
        gym: { select: { gymName: true, address: true } },
        rule: true
      }
    });
  }

  async toggleDeliveryStatus(logId: string, isDelivered: boolean) {
    return this.prisma.rewardLog.update({
      where: { id: logId },
      data: { isDelivered }
    });
  }

  // Fetch the next reward a user should aim for based on their current streak
  // Used by the mobile app to display the correct target
  async getNextRewardForUser(userId: string) {
    // Get the user's current streak and gym membership
    const profile = await this.prisma.user_profiles.findUnique({
      where: { user_id: userId }
    });
    const streak = profile?.streak || 0;

    // Find all members linked to this user to determine their gym
    const member = await this.prisma.gymMember.findFirst({
      where: { appUserId: userId, status: 'active' }
    });
    const gymId = member?.gymId || null;

    // Find the closest active rule whose targetDays > current streak
    // Rules can be global (no gymId) or gym-specific
    const whereConditions: any = {
      status: 'Active',
      targetDays: { gt: streak }
    };
    
    // If user is in a gym, show rules that are either global OR for their gym
    if (gymId) {
      whereConditions.OR = [
        { gymId: null },
        { gymId: gymId }
      ];
      delete whereConditions.status;
      whereConditions.AND = [{ status: 'Active' }, { targetDays: { gt: streak } }];
    }

    const nextRule = await this.prisma.gamificationRule.findFirst({
      where: gymId ? {
        AND: [
          { status: 'Active' },
          { targetDays: { gte: streak } },
          { OR: [{ gymId: null }, { gymId }] }
        ]
      } : {
        status: 'Active',
        targetDays: { gte: streak },
        gymId: null
      },
      orderBy: { targetDays: 'asc' },
      include: { gym: { select: { gymName: true } } }
    });

    return {
      currentStreak: streak,
      nextRule: nextRule ? {
        id: nextRule.id,
        title: nextRule.title,
        targetDays: nextRule.targetDays,
        reward: nextRule.reward,
        daysLeft: Math.max(0, nextRule.targetDays - streak),
        progress: streak / nextRule.targetDays,
        gymName: nextRule.gym?.gymName || null,
      } : null
    };
  }
}
