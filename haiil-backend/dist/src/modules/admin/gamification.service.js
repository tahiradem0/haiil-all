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
exports.GamificationService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma.service");
let GamificationService = class GamificationService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getRules() {
        return this.prisma.gamificationRule.findMany({
            orderBy: { createdAt: 'desc' },
            include: {
                gym: { select: { gymName: true, address: true } }
            }
        });
    }
    async getRule(id) {
        return this.prisma.gamificationRule.findUnique({ where: { id } });
    }
    async createRule(title, targetDays, reward, gymId) {
        return this.prisma.gamificationRule.create({
            data: {
                title,
                targetDays,
                reward,
                ...(gymId ? { gymId } : {}),
            }
        });
    }
    async updateRule(id, updates) {
        return this.prisma.gamificationRule.update({
            where: { id },
            data: updates
        });
    }
    async deleteRule(id) {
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
    async toggleDeliveryStatus(logId, isDelivered) {
        return this.prisma.rewardLog.update({
            where: { id: logId },
            data: { isDelivered }
        });
    }
    async getNextRewardForUser(userId) {
        const profile = await this.prisma.user_profiles.findUnique({
            where: { user_id: userId }
        });
        const streak = profile?.streak || 0;
        const member = await this.prisma.gymMember.findFirst({
            where: { appUserId: userId, status: 'active' }
        });
        const gymId = member?.gymId || null;
        const whereConditions = {
            status: 'Active',
            targetDays: { gt: streak }
        };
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
};
exports.GamificationService = GamificationService;
exports.GamificationService = GamificationService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], GamificationService);
//# sourceMappingURL=gamification.service.js.map