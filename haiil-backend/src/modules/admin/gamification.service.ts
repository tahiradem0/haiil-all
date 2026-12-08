import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class GamificationService {
  constructor(private readonly prisma: PrismaService) {}

  async getRules(user?: any) {
    const where =
      user?.role === 'gym_admin' && user?.gymId
        ? { OR: [{ gymId: null }, { gymId: user.gymId }] }
        : undefined;
    return this.prisma.gamificationRule.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        gym: { select: { gymName: true, address: true } }
      }
    });
  }

  async getRule(id: string) {
    return this.prisma.gamificationRule.findUnique({ where: { id } });
  }

  async createRule(title: string, targetDays: number, reward: string, gymId?: string, user?: any) {
    const resolvedGymId = user?.role === 'gym_admin' ? user.gymId : gymId;
    return this.prisma.gamificationRule.create({
      data: {
        title,
        targetDays,
        reward,
        ...(resolvedGymId ? { gymId: resolvedGymId } : {}),
      }
    });
  }

  async updateRule(id: string, updates: any, user?: any) {
    const existing = await this.prisma.gamificationRule.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Gamification rule not found');
    if (user?.role === 'gym_admin' && existing.gymId !== user.gymId) {
      throw new ForbiddenException('You can only update rules for your own gym.');
    }
    const { gymId: _ignoredGymId, ...safeUpdates } = updates || {};
    return this.prisma.gamificationRule.update({
      where: { id },
      data: safeUpdates
    });
  }

  async deleteRule(id: string, user?: any) {
    const existing = await this.prisma.gamificationRule.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Gamification rule not found');
    if (user?.role === 'gym_admin' && existing.gymId !== user.gymId) {
      throw new ForbiddenException('You can only delete rules for your own gym.');
    }
    return this.prisma.gamificationRule.delete({ where: { id } });
  }

  async getRewardLogs(user?: any) {
    const where =
      user?.role === 'gym_admin' && user?.gymId
        ? { gymId: user.gymId }
        : undefined;
    return this.prisma.rewardLog.findMany({
      where,
      orderBy: { issuedAt: 'desc' },
      include: {
        user: { select: { name: true, phone: true, email: true } },
        gym: { select: { gymName: true, address: true } },
        rule: true
      }
    });
  }

  async toggleDeliveryStatus(logId: string, isDelivered: boolean, user?: any) {
    const existing = await this.prisma.rewardLog.findUnique({ where: { id: logId } });
    if (!existing) throw new NotFoundException('Reward log not found');
    if (user?.role === 'gym_admin' && existing.gymId !== user.gymId) {
      throw new ForbiddenException('You can only update rewards for your own gym.');
    }
    return this.prisma.rewardLog.update({
      where: { id: logId },
      data: { isDelivered }
    });
  }

  // Fetch the next reward a user should aim for based on their live consecutive streak
  // Unified across Smart Door attendance, Gym OS check-in, and Mobile workouts
  async getNextRewardForUser(userId: string) {
    const member = await this.prisma.gymMember.findFirst({
      where: { appUserId: userId },
      orderBy: { joinDate: 'desc' },
    });
    const gymId = member?.gymId || null;

    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Addis_Ababa',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
    const todayIso = `${map.year}-${map.month}-${map.day}`;
    const yestD = new Date(Date.UTC(Number(map.year), Number(map.month) - 1, Number(map.day)));
    yestD.setUTCDate(yestD.getUTCDate() - 1);
    const yestIso = yestD.toISOString().split('T')[0];

    const dateRows: Array<{ d: string }> = await this.prisma.$queryRaw`
      SELECT DISTINCT d FROM (
        SELECT TO_CHAR((wl.logged_at AT TIME ZONE 'Africa/Addis_Ababa')::date, 'YYYY-MM-DD') AS d
        FROM workout_logs wl WHERE wl.user_id = ${userId}
        UNION
        SELECT TO_CHAR((gal.time AT TIME ZONE 'Africa/Addis_Ababa')::date, 'YYYY-MM-DD') AS d
        FROM "GymAttendanceLog" gal
        JOIN "GymMember" gm ON gm.id = gal."memberId"
        WHERE gm."appUserId"::text = ${userId} AND gal.status = 'Success'
        UNION
        SELECT TO_CHAR(al.attended_date, 'YYYY-MM-DD') AS d
        FROM attendance_logs al WHERE al.user_id = ${userId}
      ) combined
      ORDER BY d DESC
      LIMIT 90
    `;
    const dateSet = new Set(dateRows.map(r => r.d).filter(Boolean));
    const sorted = Array.from(dateSet).sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));

    let streak = 0;
    if (sorted.length > 0 && sorted[0] >= yestIso) {
      let cursor = sorted[0];
      while (dateSet.has(cursor)) {
        streak += 1;
        const d = new Date(`${cursor}T12:00:00Z`);
        d.setUTCDate(d.getUTCDate() - 1);
        cursor = d.toISOString().split('T')[0];
      }
    }

    const profile = await this.prisma.user_profiles.findUnique({ where: { user_id: userId } });
    if (profile && (profile.streak || 0) !== streak) {
      await this.prisma.user_profiles.update({
        where: { user_id: userId },
        data: { streak },
      }).catch(() => {});
    }

    const nextRule = await this.prisma.gamificationRule.findFirst({
      where: gymId
        ? {
            AND: [
              { status: 'Active' },
              { targetDays: { gte: streak } },
              { OR: [{ gymId: null }, { gymId }] },
            ],
          }
        : {
            status: 'Active',
            targetDays: { gte: streak },
            gymId: null,
          },
      orderBy: { targetDays: 'asc' },
      include: { gym: { select: { gymName: true } } },
    });

    return {
      currentStreak: streak,
      todayDate: todayIso,
      nextRule: nextRule
        ? {
            id: nextRule.id,
            title: nextRule.title,
            targetDays: nextRule.targetDays,
            reward: nextRule.reward,
            daysLeft: Math.max(0, nextRule.targetDays - streak),
            progress: streak / nextRule.targetDays,
            gymName: nextRule.gym?.gymName || null,
          }
        : null,
    };
  }
}
