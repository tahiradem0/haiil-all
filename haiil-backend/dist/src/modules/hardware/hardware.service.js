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
var HardwareService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.HardwareService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma.service");
let HardwareService = HardwareService_1 = class HardwareService {
    prisma;
    logger = new common_1.Logger(HardwareService_1.name);
    manualUnlockState = {};
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getActiveUsers(gymId) {
        this.logger.log(`Fetching active users for gym ${gymId}`);
        const members = await this.prisma.gymMember.findMany({
            where: {
                gymId,
                status: 'active'
            },
            select: {
                appUserId: true
            }
        });
        const crypto = require('crypto');
        const today = new Date();
        today.setHours(23, 59, 59, 999);
        const dateStr = today.toISOString().split('T')[0];
        return members
            .filter(m => m.appUserId != null)
            .map(m => {
            const rawData = `${m.appUserId}:${dateStr}`;
            return crypto.createHmac('sha256', process.env.JWT_SECRET || 'haiil_super_secret_key_2026')
                .update(rawData)
                .digest('hex')
                .substring(0, 10);
        });
    }
    async logCheckIn(gymId, userId) {
        this.logger.log(`Hardware check-in for token/user ${userId} at gym ${gymId || 'auto-detect'}`);
        const crypto = require('crypto');
        const today = new Date();
        today.setHours(23, 59, 59, 999);
        const dateStr = today.toISOString().split('T')[0];
        let actualUserId = userId;
        if (userId && userId.length === 10) {
            const activeMembers = await this.prisma.gymMember.findMany({
                where: {
                    status: 'active',
                    ...(gymId ? { gymId } : {}),
                },
                select: { appUserId: true }
            });
            for (const m of activeMembers) {
                if (!m.appUserId)
                    continue;
                const rawData = `${m.appUserId}:${dateStr}`;
                const hash = crypto.createHmac('sha256', process.env.JWT_SECRET || 'haiil_super_secret_key_2026')
                    .update(rawData)
                    .digest('hex')
                    .substring(0, 10);
                if (hash === userId) {
                    actualUserId = m.appUserId;
                    break;
                }
            }
        }
        const member = await this.prisma.gymMember.findFirst({
            where: {
                appUserId: actualUserId,
                ...(gymId ? { gymId } : {}),
            },
            include: {
                gym: { select: { gymName: true } }
            }
        });
        if (!member) {
            return { success: false, message: 'No gym membership found for this user' };
        }
        if (member.status !== 'active') {
            return { success: false, message: `Membership is ${member.status}. Please renew.` };
        }
        await this.prisma.gymAttendanceLog.create({
            data: {
                memberId: member.id,
                gymId: member.gymId,
                status: 'Success',
                method: 'Smart Door Scan'
            }
        });
        await this.prisma.gymMember.update({
            where: { id: member.id },
            data: { isCheckedIn: true, lastCheckIn: new Date() }
        });
        return {
            success: true,
            memberName: member.name,
            gymName: member.gym.gymName
        };
    }
    getDoorStatus(gymId) {
        if (this.manualUnlockState[gymId]) {
            this.manualUnlockState[gymId] = false;
            this.logger.log(`Door for gym ${gymId} manually unlocked via dashboard.`);
            return { status: 'UNLOCK' };
        }
        return { status: 'LOCKED' };
    }
    triggerUnlock(gymId) {
        this.manualUnlockState[gymId] = true;
        setTimeout(() => {
            this.manualUnlockState[gymId] = false;
        }, 5000);
        return { success: true };
    }
};
exports.HardwareService = HardwareService;
exports.HardwareService = HardwareService = HardwareService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], HardwareService);
//# sourceMappingURL=hardware.service.js.map