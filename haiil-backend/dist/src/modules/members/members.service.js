"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var MembersService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.MembersService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma.service");
const resend_1 = require("resend");
const schedule_1 = require("@nestjs/schedule");
const bcrypt = __importStar(require("bcryptjs"));
let MembersService = MembersService_1 = class MembersService {
    prisma;
    resend;
    constructor(prisma) {
        this.prisma = prisma;
        this.resend = new resend_1.Resend(process.env.RESEND_API_KEY || 'dummy_key');
    }
    async syncAppUsers() {
        const members = await this.prisma.gymMember.findMany({
            where: { appUserId: null }
        });
        let count = 0;
        for (const member of members) {
            const appUser = await this.prisma.app_users.findFirst({
                where: {
                    OR: [
                        { phone: member.phone },
                        ...(member.email ? [{ email: member.email }] : [])
                    ]
                }
            });
            if (appUser) {
                await this.prisma.gymMember.update({
                    where: { id: member.id },
                    data: { appUserId: appUser.user_id }
                });
                count++;
            }
        }
        return { synced: count };
    }
    async generateQrPass(contact) {
        const appUser = await this.prisma.app_users.findFirst({
            where: {
                OR: [
                    { phone: contact },
                    { email: contact }
                ]
            }
        });
        if (!appUser) {
            throw new common_1.NotFoundException('User not found');
        }
        let member = await this.prisma.gymMember.findFirst({
            where: { appUserId: appUser.user_id }
        });
        if (!member) {
            member = await this.prisma.gymMember.findFirst({
                where: {
                    OR: [
                        { phone: contact },
                        { email: contact }
                    ]
                }
            });
            if (member) {
                await this.prisma.gymMember.update({
                    where: { id: member.id },
                    data: { appUserId: appUser.user_id }
                });
            }
        }
        if (!member) {
            throw new common_1.NotFoundException('Active gym membership not found');
        }
        const crypto = require('crypto');
        const today = new Date();
        today.setHours(23, 59, 59, 999);
        const expiresAt = today.getTime();
        const rawData = `${appUser.user_id}:${today.toISOString().split('T')[0]}`;
        const token = crypto.createHmac('sha256', process.env.JWT_SECRET || 'haiil_super_secret_key_2026')
            .update(rawData)
            .digest('hex')
            .substring(0, 10);
        return {
            success: true,
            token,
            expiresAt,
            gymName: "GYM",
        };
    }
    async scanQrPass(qrToken, gymId) {
        const crypto = require('crypto');
        try {
            const parts = qrToken.split('.');
            if (parts.length !== 2)
                throw new common_1.BadRequestException('Invalid token format');
            const data = parts[0];
            const signature = parts[1];
            const expectedSignature = crypto.createHmac('sha256', process.env.JWT_SECRET || 'haiil_super_secret_key_2026').update(data).digest('hex');
            if (signature !== expectedSignature) {
                throw new common_1.BadRequestException('Invalid or forged token');
            }
            const payload = JSON.parse(Buffer.from(data, 'base64').toString('utf8'));
            if (Date.now() > payload.expiresAt) {
                throw new common_1.BadRequestException('Token has expired');
            }
            if (payload.gymId !== gymId) {
                throw new common_1.BadRequestException('Token is not valid for this gym');
            }
            const member = await this.prisma.gymMember.findFirst({
                where: { appUserId: payload.userId, gymId: payload.gymId },
            });
            if (!member) {
                throw new common_1.NotFoundException('Membership not found');
            }
            await this.prisma.gymAttendanceLog.create({
                data: {
                    memberId: member.id,
                    gymId: payload.gymId,
                    status: 'Success',
                    method: 'QR Scan',
                }
            });
            if (member.appUserId) {
                await this.updateUserStreak(member.appUserId, member.lastCheckIn, new Date());
            }
            await this.prisma.gymMember.update({
                where: { id: member.id },
                data: { isCheckedIn: true, lastCheckIn: new Date() }
            });
            return { success: true, message: 'Checked in successfully', memberName: member.name };
        }
        catch (e) {
            if (e instanceof common_1.BadRequestException || e instanceof common_1.NotFoundException) {
                throw e;
            }
            throw new common_1.BadRequestException('Failed to process QR token');
        }
    }
    async addMember(gymId, name, phone, email, plan, duration) {
        let gym = await this.prisma.gymAdmin.findUnique({ where: { id: gymId } });
        if (!gym) {
            gym = await this.prisma.gymAdmin.findFirst({
                orderBy: { createdAt: 'asc' },
            });
            if (!gym)
                throw new common_1.NotFoundException('No gyms found in the database');
            gymId = gym.id;
        }
        const cleanPlan = plan.trim();
        const gymPlan = await this.prisma.gymPlan.findFirst({
            where: {
                gymId,
                name: { equals: cleanPlan, mode: 'insensitive' }
            }
        });
        let basePrice = 1500;
        if (gymPlan) {
            basePrice = gymPlan.price;
        }
        else {
            if (cleanPlan.toLowerCase() === 'premium')
                basePrice = 2499;
            else if (cleanPlan.toLowerCase() === 'annual')
                basePrice = 15000;
        }
        const amount = basePrice * duration;
        const appUser = await this.prisma.app_users.findFirst({
            where: {
                OR: [
                    { phone },
                    ...(email ? [{ email }] : [])
                ]
            }
        });
        const member = await this.prisma.gymMember.create({
            data: {
                gymId,
                name,
                phone,
                email,
                plan,
                planDuration: duration,
                status: 'pending',
                appUserId: appUser?.user_id || null,
            },
        });
        const bill = await this.prisma.memberBill.create({
            data: {
                memberId: member.id,
                gymId,
                amount,
                plan,
                duration,
                gymName: gym.gymName,
                status: 'pending',
                dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            },
        });
        return { message: 'Member added successfully', memberId: member.id, billId: bill.id };
    }
    async requestOtp(contact) {
        const member = await this.prisma.gymMember.findFirst({
            where: {
                OR: [
                    { phone: contact },
                    { email: contact }
                ]
            },
            orderBy: { joinDate: 'desc' }
        });
        if (!member) {
            throw new common_1.BadRequestException('You must be registered at a Haiil partner gym to use this app.');
        }
        const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
        const codeExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
        await this.prisma.gymMember.update({
            where: { id: member.id },
            data: { verificationCode, codeExpiresAt }
        });
        if (member.phone) {
            await this.sendSMS(member.phone, `Hello ${member.name}! Your Haiil Gym App verification code is: ${verificationCode}`);
        }
        if (member.email) {
            await this.sendEmail(member.email, `Your Haiil Verification Code`, `Hello ${member.name},\n\nYour verification code is: ${verificationCode}\n\nIt expires in 15 minutes.`);
        }
        return { message: 'Verification code sent successfully' };
    }
    async verifyCode(contact, code) {
        const member = await this.prisma.gymMember.findFirst({
            where: {
                OR: [{ phone: contact }, { email: contact }],
                verificationCode: code
            },
            orderBy: { joinDate: 'desc' }
        });
        if (!member) {
            throw new common_1.BadRequestException('Invalid code or member not found');
        }
        if (member.codeExpiresAt && member.codeExpiresAt < new Date()) {
            throw new common_1.BadRequestException('Verification code expired');
        }
        let appUser = await this.prisma.app_users.findFirst({
            where: {
                OR: [{ phone: contact }, { email: contact }]
            }
        });
        if (!appUser) {
            const dummyPassword = await bcrypt.hash('pending_pin', 10);
            appUser = await this.prisma.app_users.create({
                data: {
                    email: member.email || `${contact}@haiil.app`,
                    phone: member.phone || contact,
                    name: member.name,
                    password_hash: dummyPassword
                }
            });
        }
        await this.prisma.gymMember.update({
            where: { id: member.id },
            data: {
                verificationCode: null,
                codeExpiresAt: null,
                appUserId: appUser.user_id,
                status: 'active'
            }
        });
        const isPending = await bcrypt.compare('pending_pin', appUser.password_hash);
        const hasPin = !isPending;
        const hasProfile = true;
        return {
            message: 'Code verified successfully',
            memberId: member.id,
            hasPin,
            hasProfile
        };
    }
    async setPin(contact, pin) {
        const member = await this.prisma.gymMember.findFirst({
            where: {
                OR: [{ phone: contact }, { email: contact }]
            }
        });
        if (!member) {
            throw new common_1.BadRequestException('Member not found');
        }
        const hashedPassword = await bcrypt.hash(pin, 10);
        let appUser = await this.prisma.app_users.findFirst({
            where: { OR: [{ phone: contact }, { email: contact }] }
        });
        if (!appUser) {
            appUser = await this.prisma.app_users.create({
                data: {
                    email: member.email || `${contact}@haiil.app`,
                    phone: member.phone || contact,
                    name: member.name,
                    password_hash: hashedPassword
                }
            });
        }
        else {
            appUser = await this.prisma.app_users.update({
                where: { user_id: appUser.user_id },
                data: { password_hash: hashedPassword }
            });
        }
        await this.prisma.gymMember.update({
            where: { id: member.id },
            data: {
                appUserId: appUser.user_id,
                status: 'active'
            }
        });
        return { message: 'PIN set and member activated successfully' };
    }
    async verifyPin(contact, pin) {
        const member = await this.prisma.gymMember.findFirst({
            where: {
                OR: [{ phone: contact }, { email: contact }]
            }
        });
        if (!member) {
            throw new common_1.BadRequestException('Member not found');
        }
        const appUser = await this.prisma.app_users.findFirst({
            where: { OR: [{ phone: contact }, { email: contact }] }
        });
        if (!appUser || !appUser.password_hash) {
            throw new common_1.BadRequestException('PIN not set up');
        }
        const isMatch = await bcrypt.compare(pin, appUser.password_hash);
        if (!isMatch) {
            throw new common_1.UnauthorizedException('Incorrect PIN');
        }
        return { message: 'PIN verified successfully', memberId: member.id, appUserId: appUser.user_id };
    }
    async getMembersByGym(gymId) {
        let targetGymId = gymId;
        const gym = await this.prisma.gymAdmin.findUnique({ where: { id: gymId } });
        if (!gym) {
            const firstGym = await this.prisma.gymAdmin.findFirst({ orderBy: { createdAt: 'asc' } });
            if (!firstGym)
                throw new common_1.NotFoundException('No gyms found in the database');
            targetGymId = firstGym.id;
        }
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const members = await this.prisma.gymMember.findMany({
            where: { gymId: targetGymId },
            include: {
                bills: {
                    orderBy: { createdAt: 'desc' },
                    take: 1,
                },
                attendanceLogs: true,
                appUser: {
                    include: {
                        user_profiles: true,
                        workout_logs: {
                            orderBy: { logged_at: 'desc' },
                            take: 1
                        },
                        attendance_logs: {
                            where: { attended_date: { gte: today } }
                        }
                    }
                }
            },
            orderBy: { joinDate: 'desc' }
        });
        const activeRules = await this.prisma.gamificationRule.findMany({
            where: { status: 'Active', OR: [{ gymId: null }, { gymId: targetGymId }] }
        });
        for (const m of members) {
            if (!m.appUser?.user_profiles || !m.appUserId)
                continue;
            const currentStreak = m.appUser.user_profiles.streak || 0;
            for (const rule of activeRules) {
                if (currentStreak >= rule.targetDays) {
                    const existingLog = await this.prisma.rewardLog.findFirst({
                        where: { userId: m.appUserId, ruleId: rule.id }
                    });
                    if (!existingLog) {
                        await this.prisma.rewardLog.create({
                            data: {
                                userId: m.appUserId,
                                gymId: targetGymId,
                                ruleId: rule.id
                            }
                        });
                    }
                }
            }
        }
        return members.map(m => {
            const expiryDate = new Date(m.joinDate);
            expiryDate.setMonth(expiryDate.getMonth() + m.planDuration);
            const latestBill = m.bills?.[0];
            const paymentStatus = latestBill
                ? (latestBill.status === 'paid' ? 'Paid' : 'Unpaid')
                : 'No Bill';
            return {
                id: m.id,
                name: m.name,
                phone: m.phone || '—',
                email: m.email || '—',
                plan: m.plan,
                planDuration: m.planDuration ? `${m.planDuration} Month(s)` : '—',
                planExpiry: expiryDate.toISOString().split('T')[0],
                appLinked: m.appUserId !== null,
                haiilUserId: m.appUserId,
                status: (m.status === 'active' && m.dueDate && new Date(m.dueDate) < today)
                    ? 'Expired'
                    : m.status === 'active' ? 'Active' : (m.status === 'frozen' ? 'Frozen' : 'Pending'),
                joinDate: m.joinDate.toISOString().split('T')[0],
                visits: m.attendanceLogs ? m.attendanceLogs.filter(l => l.status === 'Success').length : 0,
                paymentStatus,
                lastPayment: latestBill?.paidAt ? latestBill.paidAt.toISOString().split('T')[0] : null,
                billAmount: latestBill?.amount || 0,
                billPlan: latestBill?.plan || m.plan,
                paidAt: latestBill?.paidAt ? latestBill.paidAt.toISOString().split('T')[0] : null,
                checkedIn: m.isCheckedIn,
                lastCheckIn: m.lastCheckIn
                    ? (m.lastCheckIn.toDateString() === new Date().toDateString() ? 'Today' : m.lastCheckIn.toISOString().split('T')[0])
                    : '—',
                workoutStats: m.appUser?.user_profiles ? {
                    currentStreak: m.appUser.user_profiles.streak,
                    totalSessions: m.appUser.user_profiles.total_workouts,
                    lastWorkout: m.appUser.workout_logs?.[0]?.logged_at
                        ? m.appUser.workout_logs[0].logged_at.toISOString().split('T')[0]
                        : '—'
                } : { currentStreak: 0, totalSessions: 0, lastWorkout: '—' }
            };
        });
    }
    async handleMidnightCheckInReset() {
        this.logger.log('Running daily midnight check-in reset...');
        try {
            const result = await this.prisma.gymMember.updateMany({
                where: { isCheckedIn: true },
                data: { isCheckedIn: false }
            });
            this.logger.log(`Check-in reset complete. Updated ${result.count} members.`);
        }
        catch (err) {
            this.logger.error('Error during midnight check-in reset:', err);
        }
    }
    async deleteMemberById(id) {
        await this.prisma.memberBill.deleteMany({
            where: { memberId: id }
        });
        await this.prisma.gymMember.delete({
            where: { id }
        });
        return { message: 'Member deleted successfully' };
    }
    async toggleFreeze(id) {
        const member = await this.prisma.gymMember.findUnique({ where: { id } });
        if (!member)
            throw new common_1.NotFoundException('Member not found');
        const newStatus = member.status === 'frozen' ? 'active' : 'frozen';
        await this.prisma.gymMember.update({
            where: { id },
            data: { status: newStatus }
        });
        return { message: `Member ${newStatus === 'frozen' ? 'frozen' : 'unfrozen'} successfully`, status: newStatus };
    }
    async changePlan(id, planName, duration) {
        const member = await this.prisma.gymMember.findUnique({
            where: { id },
            include: { gym: true }
        });
        if (!member)
            throw new common_1.NotFoundException('Member not found');
        const gymPlan = await this.prisma.gymPlan.findFirst({
            where: {
                gymId: member.gymId,
                name: { equals: planName, mode: 'insensitive' }
            }
        });
        let basePrice = 1500;
        if (gymPlan) {
            basePrice = gymPlan.price;
        }
        else {
            if (planName.toLowerCase() === 'premium')
                basePrice = 2500;
            else if (planName.toLowerCase() === 'annual')
                basePrice = 15000;
        }
        const amount = basePrice * duration;
        const now = new Date();
        await this.prisma.gymMember.update({
            where: { id },
            data: {
                plan: planName,
                planDuration: duration,
                joinDate: now
            }
        });
        await this.prisma.memberBill.create({
            data: {
                memberId: member.id,
                gymId: member.gymId,
                amount,
                plan: planName,
                duration,
                gymName: member.gym.gymName,
                status: 'pending',
                dueDate: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
            },
        });
        return { message: 'Plan updated and bill generated successfully' };
    }
    async getPendingBillsByPhone(contact) {
        try {
            if (!contact)
                return [];
            const members = await this.prisma.gymMember.findMany({
                where: { OR: [{ phone: contact }, { email: contact }] },
                include: {
                    bills: {
                        orderBy: { createdAt: 'desc' }
                    }
                }
            });
            const bills = members.flatMap(m => m.bills.map(b => ({
                id: b.id,
                gymName: b.gymName,
                amount: b.amount,
                plan: b.plan,
                duration: b.duration,
                status: b.status,
                paidAt: b.paidAt,
                dueDate: b.dueDate,
                createdAt: b.createdAt
            })));
            return bills;
        }
        catch (e) {
            console.error("Error fetching bills:", e);
            return [];
        }
    }
    async payBill(billId, appUserId) {
        const bill = await this.prisma.memberBill.findUnique({
            where: { id: billId },
            include: { member: true }
        });
        if (!bill)
            throw new common_1.NotFoundException('Bill not found');
        if (bill.status === 'paid')
            throw new common_1.BadRequestException('Bill already paid');
        await this.prisma.memberBill.update({
            where: { id: billId },
            data: {
                status: 'paid',
                paidAt: new Date(),
                appUserId: appUserId || null
            }
        });
        const newDueDate = this.calculateNewDueDate(bill.member?.dueDate, bill.duration || 1);
        await this.prisma.gymMember.update({
            where: { id: bill.memberId },
            data: {
                status: 'active',
                dueDate: newDueDate,
                appUserId: appUserId || null
            }
        });
        if (appUserId) {
            await this.prisma.gymMember.updateMany({
                where: { phone: bill.member.phone },
                data: { appUserId }
            });
        }
        return { message: 'Bill paid and member activated' };
    }
    async sendSMS(phone, message) {
        const apiKey = process.env.AFROMESSAGE_API_KEY;
        let sender = process.env.AFROMESSAGE_SENDER;
        if (sender === 'Haiil')
            sender = '';
        if (!apiKey) {
            console.log(`[MOCK SMS to ${phone}]: ${message}`);
            return;
        }
        try {
            let url = `https://api.afromessage.com/api/send?to=${encodeURIComponent(phone)}&message=${encodeURIComponent(message)}`;
            if (sender) {
                url += `&from=${encodeURIComponent(sender)}`;
            }
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                }
            });
            const data = await response.json();
            console.log(`AfroMessage response:`, data);
            if (data.errors || data.acknowledge === 'error') {
                throw new Error(data.errors?.[0] || 'Unknown AfroMessage error');
            }
        }
        catch (error) {
            console.error(`Failed to send SMS to ${phone}:`, error);
            throw new common_1.InternalServerErrorException(`SMS Failed: ${error.message}`);
        }
    }
    async sendEmail(to, subject, text) {
        const apiKey = process.env.RESEND_API_KEY;
        if (!apiKey) {
            console.log(`[MOCK EMAIL to ${to}]: ${subject}\n${text}`);
            return;
        }
        try {
            const response = await this.resend.emails.send({
                from: 'Haiil <onboarding@resend.dev>',
                to: [to],
                subject: subject,
                text: text,
            });
            if (response.error) {
                throw new Error(response.error.message);
            }
        }
        catch (error) {
            console.error(`Failed to send email to ${to}:`, error);
            throw new common_1.InternalServerErrorException(`Email Failed: ${error.message}`);
        }
    }
    async getGymProfile(gymId) {
        let gym = await this.prisma.gymAdmin.findUnique({
            where: { id: gymId },
            include: {
                transactions: {
                    orderBy: { createdAt: 'asc' }
                }
            }
        });
        if (!gym) {
            gym = await this.prisma.gymAdmin.findFirst({
                orderBy: { createdAt: 'asc' },
                include: {
                    transactions: {
                        orderBy: { createdAt: 'asc' }
                    }
                }
            });
            if (!gym)
                throw new common_1.NotFoundException('No gyms found');
        }
        let nextPayment;
        if (gym.subscriptionPaidAt) {
            const paidAt = new Date(gym.subscriptionPaidAt);
            const next = new Date(paidAt);
            next.setMonth(next.getMonth() + 1);
            nextPayment = next.toISOString().split('T')[0];
        }
        else {
            nextPayment = '2000-01-01';
        }
        return {
            id: gym.id,
            gymName: gym.gymName,
            email: gym.email,
            phone: gym.phone,
            address: gym.address,
            maxCapacity: gym.maxCapacity,
            openingTime: gym.openingTime,
            closingTime: gym.closingTime,
            logoUrl: gym.logoUrl,
            gallery: gym.gallery,
            additionalPhones: gym.additionalPhones || [],
            additionalEmails: gym.additionalEmails || [],
            latitude: gym.latitude,
            longitude: gym.longitude,
            invoices: (gym.transactions || []).map(tx => ({
                id: `INV-${tx.id.substring(0, 8).toUpperCase()}`,
                date: tx.createdAt.toISOString().split('T')[0],
                amount: `${tx.amount.toLocaleString()} ${tx.currency} (${gym.subscriptionTier || 'Plan'})`,
                status: tx.status === 'completed' ? 'Paid' : tx.status
            })),
            haiilPlan: {
                tier: gym.subscriptionTier || 'Basic',
                price: gym.subscriptionPrice || 0,
                nextPayment,
                features: gym.subscriptionTier === 'Premium' ? ['Member Management', 'Smart Door Access Control', 'Automated Billing', 'Rank #1 on Marketplace', 'Nutrition App Integration'] :
                    gym.subscriptionTier === 'Advanced' ? ['Member Management', 'Smart Door Access Control', 'Automated Billing'] :
                        ['Member Management', 'Attendance Tracking', 'Basic Reporting']
            }
        };
    }
    async updateGymProfile(gymId, gymName, phone, address, maxCapacity, openingTime, closingTime, logoUrl, gallery, additionalPhones, additionalEmails, latitude, longitude) {
        let gym = await this.prisma.gymAdmin.findUnique({ where: { id: gymId } });
        if (!gym) {
            gym = await this.prisma.gymAdmin.findFirst({ orderBy: { createdAt: 'asc' } });
            if (!gym)
                throw new common_1.NotFoundException('No gyms found');
        }
        const updated = await this.prisma.gymAdmin.update({
            where: { id: gym.id },
            data: {
                gymName,
                phone,
                address,
                maxCapacity: Number(maxCapacity),
                openingTime,
                closingTime,
                ...(logoUrl !== undefined && { logoUrl }),
                ...(gallery !== undefined && { gallery }),
                ...(additionalPhones !== undefined && { additionalPhones }),
                ...(additionalEmails !== undefined && { additionalEmails }),
                ...(latitude !== undefined && { latitude: Number(latitude) }),
                ...(longitude !== undefined && { longitude: Number(longitude) }),
            }
        });
        return {
            id: updated.id,
            gymName: updated.gymName,
            email: updated.email,
            phone: updated.phone,
            address: updated.address,
            maxCapacity: updated.maxCapacity,
            openingTime: updated.openingTime,
            closingTime: updated.closingTime,
            logoUrl: updated.logoUrl,
            gallery: updated.gallery,
            additionalPhones: updated.additionalPhones,
            additionalEmails: updated.additionalEmails,
            latitude: updated.latitude,
            longitude: updated.longitude,
        };
    }
    async getPlansByGym(gymId) {
        let targetGymId = gymId;
        const gym = await this.prisma.gymAdmin.findUnique({ where: { id: gymId } });
        if (!gym) {
            const firstGym = await this.prisma.gymAdmin.findFirst({ orderBy: { createdAt: 'asc' } });
            if (!firstGym)
                throw new common_1.NotFoundException('No gyms found');
            targetGymId = firstGym.id;
        }
        let plans = await this.prisma.gymPlan.findMany({
            where: { gymId: targetGymId },
            orderBy: { createdAt: 'asc' }
        });
        if (plans.length === 0) {
            const defaultPlans = [
                { name: 'Basic', price: 1500, currency: 'ETB', duration: '1 Month', features: ['Gym access', 'Locker'] },
                { name: 'Premium', price: 2500, currency: 'ETB', duration: '1 Month', features: ['Gym access', 'Locker', 'Group classes', 'Sauna'] },
                { name: 'Quarterly Basic', price: 4000, currency: 'ETB', duration: '3 Months', features: ['Gym access', 'Locker', '3-month discount'] },
                { name: 'Annual', price: 20000, currency: 'ETB', duration: '12 Months', features: ['All Premium features', 'Priority booking', 'Free towels'] }
            ];
            for (const p of defaultPlans) {
                await this.prisma.gymPlan.create({
                    data: {
                        gymId: targetGymId,
                        ...p,
                        active: true
                    }
                });
            }
            plans = await this.prisma.gymPlan.findMany({
                where: { gymId: targetGymId },
                orderBy: { createdAt: 'asc' }
            });
        }
        return plans;
    }
    async addPlan(gymId, data) {
        let targetGymId = gymId;
        const gym = await this.prisma.gymAdmin.findUnique({ where: { id: gymId } });
        if (!gym) {
            const firstGym = await this.prisma.gymAdmin.findFirst({ orderBy: { createdAt: 'asc' } });
            if (!firstGym)
                throw new common_1.NotFoundException('No gyms found');
            targetGymId = firstGym.id;
        }
        return this.prisma.gymPlan.create({
            data: {
                gymId: targetGymId,
                name: data.name,
                price: Number(data.price),
                currency: data.currency || 'ETB',
                duration: data.duration || '1 Month',
                features: data.features || [],
                active: true
            }
        });
    }
    async updatePlan(planId, data) {
        const plan = await this.prisma.gymPlan.findUnique({ where: { id: planId } });
        if (!plan)
            throw new common_1.NotFoundException('Plan not found');
        return this.prisma.gymPlan.update({
            where: { id: planId },
            data: {
                name: data.name,
                price: data.price !== undefined ? Number(data.price) : undefined,
                currency: data.currency,
                duration: data.duration,
                features: data.features,
                active: data.active
            }
        });
    }
    async deletePlan(planId) {
        const plan = await this.prisma.gymPlan.findUnique({ where: { id: planId } });
        if (!plan)
            throw new common_1.NotFoundException('Plan not found');
        await this.prisma.gymPlan.delete({ where: { id: planId } });
        return { message: 'Plan deleted successfully' };
    }
    async getTransactionsByGym(gymId) {
        let targetGymId = gymId;
        const gym = await this.prisma.gymAdmin.findUnique({ where: { id: gymId } });
        if (!gym) {
            const firstGym = await this.prisma.gymAdmin.findFirst({ orderBy: { createdAt: 'asc' } });
            if (!firstGym)
                throw new common_1.NotFoundException('No gyms found');
            targetGymId = firstGym.id;
        }
        const expiredMembers = await this.prisma.gymMember.findMany({
            where: {
                gymId: targetGymId,
                dueDate: { lt: new Date() }
            }
        });
        for (const member of expiredMembers) {
            const existingPending = await this.prisma.memberBill.findFirst({
                where: {
                    memberId: member.id,
                    status: { in: ['pending', 'Pending'] }
                }
            });
            if (!existingPending) {
                const plan = await this.prisma.gymPlan.findFirst({
                    where: { gymId: targetGymId, name: member.plan }
                });
                const amount = plan ? plan.price * (member.planDuration || 1) : 0;
                await this.prisma.memberBill.create({
                    data: {
                        memberId: member.id,
                        gymId: targetGymId,
                        appUserId: member.appUserId,
                        amount: amount,
                        plan: member.plan || 'Basic',
                        duration: member.planDuration || 1,
                        gymName: gym?.gymName || '',
                        dueDate: member.dueDate || new Date()
                    }
                });
            }
        }
        const allBills = await this.prisma.memberBill.findMany({
            where: {
                gymId: targetGymId,
            },
            include: {
                member: true
            },
            orderBy: {
                createdAt: 'desc'
            }
        });
        return allBills.map(bill => {
            const displayDate = bill.paidAt || bill.createdAt;
            const monthKey = `${displayDate.getFullYear()}-${String(displayDate.getMonth() + 1).padStart(2, '0')}`;
            let method = '—';
            if (bill.status === 'paid') {
                method = bill.appUserId ? 'App' : 'Chapa';
            }
            return {
                id: bill.id,
                member: bill.member?.name || bill.gymName || 'Walk-in Member',
                phone: bill.member?.phone || '—',
                amount: bill.amount,
                type: bill.plan,
                duration: bill.duration ? `${bill.duration} Month(s)` : '—',
                date: displayDate.toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' }),
                month: monthKey,
                status: bill.status === 'paid' ? 'Success' : 'Pending',
                method
            };
        });
    }
    calculateNewDueDate(currentDueDate, monthsToAdd) {
        const now = new Date();
        const baseDate = (currentDueDate && currentDueDate > now) ? currentDueDate : now;
        const newDate = new Date(baseDate);
        newDate.setMonth(newDate.getMonth() + monthsToAdd);
        return newDate;
    }
    async recordCashPayment(gymId, memberName, phone, planId, months, amount) {
        let targetGymId = gymId;
        let gym = await this.prisma.gymAdmin.findUnique({ where: { id: gymId } });
        if (!gym) {
            gym = await this.prisma.gymAdmin.findFirst({ orderBy: { createdAt: 'asc' } });
            if (!gym)
                throw new common_1.NotFoundException('No gyms found');
            targetGymId = gym.id;
        }
        let planName = 'Manual Payment';
        if (planId) {
            const plan = await this.prisma.gymPlan.findUnique({ where: { id: planId } });
            if (plan)
                planName = plan.name;
        }
        let member = await this.prisma.gymMember.findFirst({
            where: {
                gymId: targetGymId,
                phone
            }
        });
        const newDueDate = this.calculateNewDueDate(member?.dueDate, months);
        if (!member) {
            member = await this.prisma.gymMember.create({
                data: {
                    gymId: targetGymId,
                    name: memberName,
                    phone,
                    status: 'active',
                    plan: planName,
                    planDuration: months,
                    dueDate: newDueDate
                }
            });
        }
        else {
            await this.prisma.gymMember.update({
                where: { id: member.id },
                data: {
                    plan: planName,
                    planDuration: months,
                    status: 'active',
                    dueDate: newDueDate
                }
            });
        }
        const bill = await this.prisma.memberBill.create({
            data: {
                memberId: member.id,
                gymId: targetGymId,
                amount: Number(amount),
                plan: planName,
                duration: Number(months),
                gymName: gym.gymName,
                status: 'paid',
                paidAt: new Date(),
                dueDate: new Date()
            }
        });
        await this.prisma.gymTransaction.create({
            data: {
                gymId: targetGymId,
                amount: Number(amount),
                currency: 'ETB',
                type: planName,
                status: 'completed'
            }
        });
        return { message: 'Cash payment recorded successfully', billId: bill.id };
    }
    async saveOnboardingProfile(contact, profile) {
        const appUser = await this.prisma.app_users.findFirst({
            where: { OR: [{ phone: contact }, { email: contact }] }
        });
        if (!appUser) {
            throw new common_1.NotFoundException('App user not found for the given contact');
        }
        const member = await this.prisma.gymMember.findFirst({
            where: { OR: [{ phone: contact }, { email: contact }] },
            include: { gym: true },
            orderBy: { joinDate: 'desc' }
        });
        let gymName = null;
        if (member && member.gym) {
            gymName = member.gym.gymName;
        }
        else {
            const firstGym = await this.prisma.gymAdmin.findFirst({
                orderBy: { createdAt: 'asc' }
            });
            if (firstGym) {
                gymName = firstGym.gymName;
            }
        }
        const data = {
            age: profile.age ? parseInt(profile.age, 10) : null,
            sex: profile.sex || 'male',
            height_cm: profile.height_cm ? parseFloat(profile.height_cm) : null,
            weight_kg: profile.weight_kg ? parseFloat(profile.weight_kg) : null,
            waist_cm: profile.waist_cm ? parseFloat(profile.waist_cm) : null,
            neck_cm: profile.neck_cm ? parseFloat(profile.neck_cm) : null,
            hip_cm: profile.hip_cm ? parseFloat(profile.hip_cm) : null,
            goal: profile.goal || 'muscle_gain',
            meals_per_day: profile.meals_per_day_default || '3',
            food_culture: profile.food_culture || 'global',
            allergies: profile.allergies || [],
            restrictions: profile.religious_restrictions || [],
            conditions: profile.health_conditions || [],
            disliked_foods: profile.disliked_foods || [],
            gym_name: gymName,
        };
        const savedProfile = await this.prisma.user_profiles.upsert({
            where: { user_id: appUser.user_id },
            create: {
                user_id: appUser.user_id,
                ...data,
            },
            update: data,
        });
        return { message: 'Profile saved successfully', profile: savedProfile };
    }
    async getMobileUserProfile(contact) {
        try {
            if (!contact)
                return { error: "No contact provided" };
            const appUser = await this.prisma.app_users.findFirst({
                where: { OR: [{ phone: contact }, { email: contact }] },
                include: {
                    user_profiles: true,
                }
            });
            if (!appUser) {
                return { success: false, message: 'User not found' };
            }
            const member = await this.prisma.gymMember.findFirst({
                where: { OR: [{ phone: contact }, { email: contact }] },
                include: { gym: true },
                orderBy: { joinDate: 'desc' }
            });
            const profile = appUser.user_profiles || {
                streak: 0,
                total_workouts: 0,
                weight_kg: 0,
                height_cm: 0,
                waist_cm: 0,
                neck_cm: 0,
                hip_cm: 0,
                goal: '',
                age: 0,
                date_of_birth: null,
            };
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
            const logs = await this.prisma.attendance_logs.count({
                where: {
                    user_id: appUser.user_id,
                    attended_date: { gte: thirtyDaysAgo }
                }
            });
            const attendancePercentage = Math.round((logs / 30) * 100);
            let capacity = 0;
            let maxCapacity = 0;
            let monthlyFee = 0;
            if (member?.gymId) {
                capacity = await this.prisma.gymMember.count({
                    where: { gymId: member.gymId, isCheckedIn: true }
                });
                maxCapacity = member.gym?.maxCapacity || 100;
                if (member.plan) {
                    const gymPlan = await this.prisma.gymPlan.findFirst({
                        where: { gymId: member.gymId, name: member.plan }
                    });
                    if (gymPlan) {
                        monthlyFee = gymPlan.price;
                    }
                }
            }
            const todayStart = new Date();
            todayStart.setHours(0, 0, 0, 0);
            const hydrationLogsToday = await this.prisma.hydration_logs.findMany({
                where: {
                    user_id: appUser.user_id,
                    logged_at: { gte: todayStart }
                }
            });
            const todayHydrationMl = hydrationLogsToday.reduce((sum, log) => sum + log.amount_ml, 0);
            const todayWorkout = await this.prisma.workoutPlan.findFirst({
                where: {
                    user_id: appUser.user_id,
                    date: { gte: todayStart }
                }
            });
            const todayCaloriesBurned = todayWorkout ? todayWorkout.calories : 0;
            const todayWorkoutDone = todayWorkout ? 1 : 0;
            return {
                id: appUser.user_id,
                name: member?.name || appUser.name,
                email: appUser.email,
                phone: appUser.phone,
                stats: {
                    streak: profile.streak || 0,
                    totalWorkouts: profile.total_workouts || 0,
                    attendance: attendancePercentage > 100 ? 100 : attendancePercentage,
                    weight: profile.weight_kg,
                    height: profile.height_cm,
                    waist: profile.waist_cm,
                    chest: profile.chest_cm,
                    bodyFat: profile.body_fat_percentage,
                    goal: profile.goal,
                    hydrationFactors: profile.hydration_factors || [],
                    todayHydrationMl: todayHydrationMl,
                    todayCaloriesBurned: todayCaloriesBurned,
                    todayWorkoutDone: todayWorkoutDone,
                },
                schedule: {
                    customSplit: profile.custom_split,
                    trainingDays: profile.training_days,
                },
                personal: {
                    age: profile.age,
                    dateOfBirth: profile.date_of_birth,
                    avatarColor: profile.avatar_color,
                },
                gym: {
                    name: member?.gym?.gymName || profile.gym_name || 'Not Enrolled',
                    membershipType: member?.plan || 'N/A',
                    memberSince: member?.joinDate ? member.joinDate.toISOString().split('T')[0] : 'N/A',
                    monthlyFee: monthlyFee,
                    nextPaymentDate: member?.dueDate ? member.dueDate.toISOString().split('T')[0] : 'N/A',
                    capacity,
                    maxCapacity
                }
            };
        }
        catch (e) {
            console.error("Error fetching mobile profile:", e);
            return { success: false, message: 'Server error' };
        }
    }
    async updateMobileUserProfile(contact, data) {
        const appUser = await this.prisma.app_users.findFirst({
            where: { OR: [{ phone: contact }, { email: contact }] },
        });
        if (!appUser) {
            throw new common_1.NotFoundException('User not found in app users');
        }
        const updateData = {};
        if (data.name)
            updateData.name = data.name;
        if (data.email)
            updateData.email = data.email;
        let updatedUser = appUser;
        if (Object.keys(updateData).length > 0) {
            updatedUser = await this.prisma.app_users.update({
                where: { user_id: appUser.user_id },
                data: updateData,
            });
            const memberUpdate = {};
            if (data.name)
                memberUpdate.name = data.name;
            if (data.email)
                memberUpdate.email = data.email;
            await this.prisma.gymMember.updateMany({
                where: { appUserId: appUser.user_id },
                data: memberUpdate,
            });
        }
        if (data.daily_budget !== undefined || data.meals_today_override !== undefined || data.current_sickness !== undefined || data.weekly_feedback !== undefined) {
            const profileUpdate = { updated_at: new Date() };
            if (data.daily_budget !== undefined)
                profileUpdate.daily_budget = data.daily_budget;
            if (data.meals_today_override !== undefined)
                profileUpdate.meals_today_override = data.meals_today_override ? parseInt(data.meals_today_override) : null;
            if (data.current_sickness !== undefined)
                profileUpdate.current_sickness = data.current_sickness;
            if (data.weekly_feedback !== undefined)
                profileUpdate.weekly_feedback = data.weekly_feedback;
            await this.prisma.user_profiles.upsert({
                where: { user_id: appUser.user_id },
                update: profileUpdate,
                create: {
                    user_id: appUser.user_id,
                    ...profileUpdate
                }
            });
        }
        return {
            message: 'Profile updated successfully',
            user: {
                id: updatedUser.user_id,
                name: updatedUser.name,
                email: updatedUser.email,
                phone: updatedUser.phone,
            }
        };
    }
    async updateBiometrics(contact, data) {
        const appUser = await this.prisma.app_users.findFirst({
            where: { OR: [{ phone: contact }, { email: contact }] },
        });
        if (!appUser) {
            throw new common_1.NotFoundException('User not found');
        }
        const upsertedProfile = await this.prisma.user_profiles.upsert({
            where: { user_id: appUser.user_id },
            update: {
                weight_kg: data.weight,
                height_cm: data.height,
                waist_cm: data.waist,
                chest_cm: data.chest,
                body_fat_percentage: data.bodyFat,
                goal: data.goal,
                updated_at: new Date()
            },
            create: {
                user_id: appUser.user_id,
                weight_kg: data.weight,
                height_cm: data.height,
                waist_cm: data.waist,
                chest_cm: data.chest,
                body_fat_percentage: data.bodyFat,
                goal: data.goal || 'muscle_gain',
            }
        });
        return {
            message: 'Biometrics updated successfully',
            stats: {
                weight: upsertedProfile.weight_kg,
                height: upsertedProfile.height_cm,
                waist: upsertedProfile.waist_cm,
                chest: upsertedProfile.chest_cm,
                bodyFat: upsertedProfile.body_fat_percentage,
                goal: upsertedProfile.goal
            }
        };
    }
    async logHydration(contact, amount_ml) {
        const appUser = await this.prisma.app_users.findFirst({
            where: { OR: [{ phone: contact }, { email: contact }] },
        });
        if (!appUser) {
            throw new common_1.NotFoundException('User not found');
        }
        await this.prisma.hydration_logs.create({
            data: {
                user_id: appUser.user_id,
                amount_ml: amount_ml
            }
        });
        return { message: 'Hydration logged successfully' };
    }
    async updateWeeklySchedule(contact, schedule) {
        const appUser = await this.prisma.app_users.findFirst({
            where: { OR: [{ phone: contact }, { email: contact }] },
        });
        if (!appUser) {
            throw new common_1.NotFoundException('User not found');
        }
        let restDays = [];
        for (const [day, parts] of Object.entries(schedule)) {
            if (Array.isArray(parts) && (parts.includes('Rest') || parts.length === 0)) {
                restDays.push(day);
            }
            else if (typeof parts === 'string' && parts.toLowerCase() === 'rest') {
                restDays.push(day);
            }
        }
        const trainingDaysCount = 7 - restDays.length;
        await this.prisma.user_profiles.upsert({
            where: { user_id: appUser.user_id },
            update: {
                custom_split: schedule,
                rest_days: restDays,
                training_days: String(trainingDaysCount),
            },
            create: {
                user_id: appUser.user_id,
                custom_split: schedule,
                rest_days: restDays,
                training_days: String(trainingDaysCount),
            }
        });
        return {
            message: 'Schedule updated successfully',
            trainingDays: trainingDaysCount,
            restDays,
            schedule
        };
    }
    async updateBirthday(contact, dateOfBirth) {
        const appUser = await this.prisma.app_users.findFirst({
            where: { OR: [{ phone: contact }, { email: contact }] },
        });
        if (!appUser) {
            throw new common_1.NotFoundException('User not found');
        }
        const dob = new Date(dateOfBirth);
        const ageDifMs = Date.now() - dob.getTime();
        const ageDate = new Date(ageDifMs);
        const calculatedAge = Math.abs(ageDate.getUTCFullYear() - 1970);
        await this.prisma.user_profiles.upsert({
            where: { user_id: appUser.user_id },
            update: {
                date_of_birth: dob,
                age: calculatedAge
            },
            create: {
                user_id: appUser.user_id,
                date_of_birth: dob,
                age: calculatedAge
            }
        });
        return { message: 'Birthday saved successfully', age: calculatedAge };
    }
    async initializeChapaPayment(billId, returnUrl) {
        const bill = await this.prisma.memberBill.findUnique({
            where: { id: billId },
            include: {
                member: true,
            }
        });
        if (!bill)
            throw new common_1.NotFoundException('Bill not found');
        const txRef = `tx-${bill.id.split('-')[0]}-${Date.now()}`;
        const CHAPA_URL = "https://api.chapa.co/v1/transaction/initialize";
        const modeSetting = await this.prisma.systemSetting.findUnique({ where: { key: 'CHAPA_MODE' } });
        const isLive = modeSetting?.value === 'live';
        const CHAPA_KEY = isLive ? process.env.CHAPA_LIVE_SECRET_KEY : process.env.CHAPA_SECRET_KEY;
        if (!CHAPA_KEY)
            throw new common_1.InternalServerErrorException('Chapa key not configured');
        const payload = {
            amount: bill.amount.toString(),
            currency: "ETB",
            email: bill.member.email || "test@test.com",
            first_name: bill.member.name.split(' ')[0] || "User",
            last_name: bill.member.name.split(' ').slice(1).join(' ') || "Name",
            tx_ref: txRef,
            callback_url: `${process.env.BACKEND_PUBLIC_URL || 'http://localhost:4000'}/members/bills/chapa-webhook`,
            return_url: `${process.env.BACKEND_PUBLIC_URL || 'http://localhost:4000'}/members/bills/chapa-return?tx_ref=${txRef}&bill_id=${bill.id}&app_return_url=${encodeURIComponent(returnUrl)}`,
            customization: {
                title: "Haiil Gym Bill",
                description: `Payment for ${bill.plan} plan at ${bill.gymName}`
            }
        };
        const response = await fetch(CHAPA_URL, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${CHAPA_KEY}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });
        if (!response.ok) {
            const text = await response.text();
            console.error('Chapa init failed', text);
            throw new common_1.InternalServerErrorException('Failed to initialize payment with Chapa');
        }
        const data = await response.json();
        return { checkout_url: data.data.checkout_url, tx_ref: txRef };
    }
    async verifyChapaPayment(txRef, billId) {
        const CHAPA_URL = `https://api.chapa.co/v1/transaction/verify/${txRef}`;
        const modeSetting = await this.prisma.systemSetting.findUnique({ where: { key: 'CHAPA_MODE' } });
        const isLive = modeSetting?.value === 'live';
        const CHAPA_KEY = isLive ? process.env.CHAPA_LIVE_SECRET_KEY : process.env.CHAPA_SECRET_KEY;
        if (!CHAPA_KEY)
            throw new common_1.InternalServerErrorException('Chapa key not configured');
        const response = await fetch(CHAPA_URL, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${CHAPA_KEY}`
            }
        });
        if (!response.ok) {
            const errText = await response.text();
            console.error('Chapa verify failed with non-200:', errText);
            throw new common_1.InternalServerErrorException('Failed to verify payment with Chapa');
        }
        const data = await response.json();
        console.log('Chapa verify response:', JSON.stringify(data, null, 2));
        if (data.status === 'success' && data.data.status === 'success') {
            const bill = await this.prisma.memberBill.update({
                where: { id: billId },
                data: { status: 'paid', paidAt: new Date() },
                include: { member: true }
            });
            const newDueDate = this.calculateNewDueDate(bill.member?.dueDate, bill.duration);
            await this.prisma.gymMember.update({
                where: { id: bill.memberId },
                data: { status: 'active', dueDate: newDueDate }
            });
            return { status: 'success' };
        }
        else {
            throw new common_1.BadRequestException(`Payment verification failed. Status: ${data?.data?.status || data.status}`);
        }
    }
    async handleChapaReturn(txRef, billId, appReturnUrl) {
        try {
            await this.verifyChapaPayment(txRef, billId);
        }
        catch (err) {
            console.error('Chapa return verify error:', err.message);
        }
        const targetUrl = appReturnUrl || "haiiluserapp://";
        return `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Payment Successful</title>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; text-align: center; background-color: #f8fafc; padding: 40px 20px; margin: 0; }
          .card { background: white; max-width: 400px; margin: 0 auto; padding: 40px 30px; border-radius: 16px; box-shadow: 0 10px 25px rgba(0,0,0,0.05); }
          .icon { font-size: 64px; color: #10b981; margin-bottom: 20px; }
          h1 { color: #0f172a; font-size: 24px; margin-bottom: 10px; }
          p { color: #64748b; font-size: 15px; margin-bottom: 30px; line-height: 1.5; }
          .btn { background: #0f172a; color: white; text-decoration: none; padding: 14px 24px; border-radius: 99px; font-weight: 600; display: inline-block; transition: all 0.2s; }
          .btn:active { transform: scale(0.98); }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="icon">✓</div>
          <h1>Payment Received</h1>
          <p>Your gym membership has been successfully renewed. You can now return to the app.</p>
          <button onclick="returnToApp()" class="btn">Return to App</button>
        </div>
        <script>
          function returnToApp() {
            // If opened in a popup window, try to close it
            if (window.opener && !window.opener.closed) {
              window.close();
            }
            window.location.href = "${targetUrl}";
          }
          setTimeout(returnToApp, 3000);
        </script>
      </body>
      </html>
    `;
    }
    async checkInMember(contact, memberId) {
        let member;
        if (memberId) {
            member = await this.prisma.gymMember.findUnique({ where: { id: memberId } });
        }
        else if (contact) {
            member = await this.prisma.gymMember.findFirst({
                where: { OR: [{ phone: contact }, { email: contact }] },
                orderBy: { joinDate: 'desc' }
            });
        }
        if (!member)
            throw new common_1.NotFoundException('Member not found');
        const orConditions = [];
        if (member.phone)
            orConditions.push({ phone: member.phone });
        if (member.email)
            orConditions.push({ email: member.email });
        const appUser = await this.prisma.app_users.findFirst({
            where: { OR: orConditions },
            include: { user_profiles: true }
        });
        if (appUser) {
            await this.updateUserStreak(appUser.user_id, member.lastCheckIn, new Date());
        }
        await this.prisma.gymMember.update({
            where: { id: member.id },
            data: { isCheckedIn: true, lastCheckIn: new Date() }
        });
        return { success: true, member };
    }
    async updateAvatarColor(contact, avatarColor) {
        const appUser = await this.prisma.app_users.findFirst({
            where: { OR: [{ phone: contact }, { email: contact }] },
        });
        if (!appUser) {
            throw new common_1.NotFoundException('User not found');
        }
        await this.prisma.user_profiles.upsert({
            where: { user_id: appUser.user_id },
            update: { avatar_color: avatarColor },
            create: { user_id: appUser.user_id, avatar_color: avatarColor }
        });
        return { success: true };
    }
    async getAttendanceLogs(contact) {
        const appUser = await this.prisma.app_users.findFirst({
            where: { OR: [{ phone: contact }, { email: contact }] }
        });
        if (!appUser)
            return [];
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const logs = await this.prisma.attendance_logs.findMany({
            where: {
                user_id: appUser.user_id,
                attended_date: { gte: thirtyDaysAgo }
            },
            select: { attended_date: true }
        });
        return logs.map(l => ({
            date: l.attended_date.toISOString().split('T')[0],
            attended: true
        }));
    }
    logger = new common_1.Logger(MembersService_1.name);
    async handleSubscriptionExpiry() {
        this.logger.log('Running subscription expiry check...');
        const now = new Date();
        const expiredMembers = await this.prisma.gymMember.findMany({
            where: {
                status: 'active',
                dueDate: { lt: now, not: null }
            },
            include: { gym: true, appUser: true }
        });
        this.logger.log(`Found ${expiredMembers.length} expired member(s).`);
        for (const member of expiredMembers) {
            await this.prisma.gymMember.update({
                where: { id: member.id },
                data: { status: 'pending' }
            });
            const plan = await this.prisma.gymPlan.findFirst({
                where: { gymId: member.gymId, name: member.plan }
            });
            const amount = plan ? plan.price * member.planDuration : 0;
            await this.prisma.memberBill.create({
                data: {
                    memberId: member.id,
                    gymId: member.gymId,
                    appUserId: member.appUserId,
                    amount,
                    plan: member.plan,
                    duration: member.planDuration,
                    gymName: member.gym.gymName,
                    status: 'pending',
                    dueDate: new Date()
                }
            });
            if (member.phone) {
                await this.sendSmsViaAfromessage(member.phone, `Hi ${member.name}, your ${member.plan} subscription at ${member.gym.gymName} has expired. Please renew through the Haiil app to continue your gym access.`);
            }
            if (member.email || member.appUser?.email) {
                const email = member.email || member.appUser?.email;
                try {
                    await this.resend.emails.send({
                        from: 'Haiil <onboarding@resend.dev>',
                        to: email,
                        subject: `Your ${member.plan} subscription has expired - ${member.gym.gymName}`,
                        html: `
              <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 30px;">
                <h2 style="color: #0f172a;">Subscription Expired</h2>
                <p>Hi <strong>${member.name}</strong>,</p>
                <p>Your <strong>${member.plan}</strong> subscription at <strong>${member.gym.gymName}</strong> has expired.</p>
                <p>Please open the Haiil app and renew your membership to continue your gym access.</p>
                <p style="color: #64748b; font-size: 13px; margin-top: 30px;">— The Haiil Team</p>
              </div>
            `
                    });
                    this.logger.log(`Expiry email sent to ${email}`);
                }
                catch (err) {
                    this.logger.error(`Failed to send expiry email to ${email}:`, err.message);
                }
            }
            this.logger.log(`Expired member ${member.name} (${member.phone}) notified and set to pending.`);
        }
    }
    async handleDailyStreakCheck() {
        this.logger.log('Running daily streak tolerance and destruction check...');
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const dayName = today.toLocaleDateString('en-US', { weekday: 'long' });
        const currentMonthStr = `${today.getFullYear()}-${today.getMonth() + 1}`;
        const profiles = await this.prisma.user_profiles.findMany({
            where: { streak: { gt: 0 } }
        });
        for (const profile of profiles) {
            const restDays = profile.rest_days || [];
            if (restDays.includes(dayName) || restDays.includes('Rest'))
                continue;
            const attendedToday = await this.prisma.attendance_logs.findFirst({
                where: { user_id: profile.user_id, attended_date: today }
            });
            if (!attendedToday) {
                let missedCount = profile.missed_days_this_month || 0;
                if (profile.last_miss_month !== currentMonthStr) {
                    missedCount = 0;
                }
                missedCount += 1;
                if (missedCount > 2) {
                    await this.prisma.user_profiles.update({
                        where: { user_id: profile.user_id },
                        data: {
                            streak: 0,
                            missed_days_this_month: 0,
                            last_miss_month: currentMonthStr
                        }
                    });
                    this.logger.log(`Streak destroyed for user ${profile.user_id} (Missed > 2 days)`);
                }
                else {
                    await this.prisma.user_profiles.update({
                        where: { user_id: profile.user_id },
                        data: {
                            missed_days_this_month: missedCount,
                            last_miss_month: currentMonthStr
                        }
                    });
                    this.logger.log(`Streak spared for user ${profile.user_id} (Tolerance used: ${missedCount}/2)`);
                }
            }
        }
    }
    async sendSmsViaAfromessage(to, message) {
        const apiKey = process.env.AFROMESSAGE_API_KEY;
        let sender = process.env.AFROMESSAGE_SENDER || '';
        if (sender === 'Haiil')
            sender = '';
        if (!apiKey) {
            this.logger.warn('AFROMESSAGE_API_KEY not set, skipping SMS.');
            return;
        }
        try {
            const response = await fetch('https://api.afromessage.com/api/send', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    from: sender,
                    to,
                    message
                })
            });
            const data = await response.json();
            this.logger.log(`Afromessage SMS sent to ${to}: ${JSON.stringify(data)}`);
        }
        catch (err) {
            this.logger.error(`Failed to send SMS via Afromessage to ${to}:`, err.message);
        }
    }
    async toggleCheckIn(memberId) {
        const member = await this.prisma.gymMember.findUnique({
            where: { id: memberId },
            include: { gym: true }
        });
        if (!member)
            throw new common_1.NotFoundException('Member not found');
        const newCheckedIn = !member.isCheckedIn;
        await this.prisma.gymMember.update({
            where: { id: memberId },
            data: {
                isCheckedIn: newCheckedIn,
                lastCheckIn: newCheckedIn ? new Date() : member.lastCheckIn
            }
        });
        if (newCheckedIn) {
            await this.prisma.gymAttendanceLog.create({
                data: {
                    memberId: member.id,
                    gymId: member.gymId,
                    status: 'Success',
                    method: 'Manual Check-in'
                }
            });
            const orConditions = [];
            if (member.phone)
                orConditions.push({ phone: member.phone });
            if (member.email)
                orConditions.push({ email: member.email });
            if (orConditions.length > 0) {
                const appUser = await this.prisma.app_users.findFirst({
                    where: { OR: orConditions },
                    include: { user_profiles: true }
                });
                if (appUser) {
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    const existing = await this.prisma.attendance_logs.findFirst({
                        where: { user_id: appUser.user_id, attended_date: today }
                    });
                    if (!existing) {
                        await this.prisma.attendance_logs.create({
                            data: { user_id: appUser.user_id, attended_date: today, status: 'attended' }
                        });
                        let currentStreak = appUser.user_profiles?.streak || 0;
                        let missedCount = appUser.user_profiles?.missed_days_this_month || 0;
                        const currentMonthStr = `${today.getFullYear()}-${today.getMonth() + 1}`;
                        let lastMissMonth = appUser.user_profiles?.last_miss_month;
                        if (lastMissMonth !== currentMonthStr) {
                            missedCount = 0;
                            lastMissMonth = currentMonthStr;
                        }
                        const lastAttendance = await this.prisma.attendance_logs.findFirst({
                            where: { user_id: appUser.user_id, attended_date: { lt: today } },
                            orderBy: { attended_date: 'desc' }
                        });
                        if (lastAttendance) {
                            const msInDay = 24 * 60 * 60 * 1000;
                            const diffDays = Math.round((today.getTime() - lastAttendance.attended_date.getTime()) / msInDay);
                            const daysMissed = diffDays - 1;
                            if (daysMissed > 0) {
                                missedCount += daysMissed;
                                if (missedCount > 2) {
                                    currentStreak = 0;
                                    missedCount = 0;
                                }
                            }
                        }
                        const currentTotal = appUser.user_profiles?.total_workouts || 0;
                        const newStreak = currentStreak + 1;
                        await this.prisma.user_profiles.upsert({
                            where: { user_id: appUser.user_id },
                            update: {
                                streak: newStreak,
                                total_workouts: currentTotal + 1,
                                missed_days_this_month: missedCount,
                                last_miss_month: lastMissMonth
                            },
                            create: {
                                user_id: appUser.user_id,
                                streak: newStreak,
                                total_workouts: currentTotal + 1,
                                missed_days_this_month: missedCount,
                                last_miss_month: lastMissMonth
                            }
                        });
                        const activeRules = await this.prisma.gamificationRule.findMany({
                            where: { status: 'Active', targetDays: newStreak }
                        });
                        for (const rule of activeRules) {
                            const today = new Date();
                            today.setHours(0, 0, 0, 0);
                            const existingLog = await this.prisma.rewardLog.findFirst({
                                where: {
                                    userId: appUser.user_id,
                                    ruleId: rule.id,
                                    issuedAt: { gte: today }
                                }
                            });
                            if (!existingLog) {
                                await this.prisma.rewardLog.create({
                                    data: {
                                        userId: appUser.user_id,
                                        gymId: member.gymId,
                                        ruleId: rule.id
                                    }
                                });
                            }
                        }
                    }
                }
            }
        }
        return { memberId, isCheckedIn: newCheckedIn };
    }
    async getGymAttendanceLogs(gymId) {
        let targetGymId = gymId;
        const gym = await this.prisma.gymAdmin.findUnique({ where: { id: gymId } });
        if (!gym) {
            const first = await this.prisma.gymAdmin.findFirst({ orderBy: { createdAt: 'asc' } });
            if (!first)
                throw new common_1.NotFoundException('No gyms found');
            targetGymId = first.id;
        }
        const logs = await this.prisma.gymAttendanceLog.findMany({
            where: { gymId: targetGymId },
            include: { member: { select: { name: true } } },
            orderBy: { time: 'desc' },
            take: 50
        });
        return logs.map(log => ({
            id: log.id,
            member: log.member.name,
            method: log.method,
            status: log.status,
            time: log.time.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', hour12: true })
        }));
    }
    async getGymMembersWithCheckIn(gymId) {
        let targetGymId = gymId;
        const gym = await this.prisma.gymAdmin.findUnique({ where: { id: gymId } });
        if (!gym) {
            const first = await this.prisma.gymAdmin.findFirst({ orderBy: { createdAt: 'asc' } });
            if (!first)
                throw new common_1.NotFoundException('No gyms found');
            targetGymId = first.id;
        }
        const members = await this.prisma.gymMember.findMany({
            where: { gymId: targetGymId }
        });
        return members.map(m => ({
            id: m.id,
            name: m.name,
            phone: m.phone,
            plan: m.plan,
            status: (m.status === 'active' && m.dueDate && new Date(m.dueDate) < new Date())
                ? 'Expired'
                : m.status === 'active' ? 'Active' : m.status === 'frozen' ? 'Frozen' : 'Pending',
            isCheckedIn: m.isCheckedIn,
            lastCheckIn: m.lastCheckIn
                ? m.lastCheckIn.toLocaleDateString('en', { month: 'short', day: 'numeric' }) === new Date().toLocaleDateString('en', { month: 'short', day: 'numeric' })
                    ? 'Today'
                    : m.lastCheckIn.toLocaleDateString('en', { month: 'short', day: 'numeric' })
                : '—'
        }));
    }
    async updateUserStreak(appUserId, lastCheckIn, checkInDate) {
        if (!appUserId)
            return;
        const profile = await this.prisma.user_profiles.findUnique({
            where: { user_id: appUserId }
        });
        const today = new Date(checkInDate);
        today.setHours(0, 0, 0, 0);
        const existing = await this.prisma.attendance_logs.findFirst({
            where: { user_id: appUserId, attended_date: today }
        });
        if (existing) {
            return;
        }
        await this.prisma.attendance_logs.create({
            data: {
                user_id: appUserId,
                attended_date: today,
                status: 'attended'
            }
        });
        if (!profile)
            return;
        let newStreak = profile.streak || 0;
        if (lastCheckIn) {
            const lastDate = new Date(lastCheckIn);
            lastDate.setHours(0, 0, 0, 0);
            const diffTime = today.getTime() - lastDate.getTime();
            const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
            if (diffDays === 1) {
                newStreak += 1;
            }
            else if (diffDays > 1) {
                const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                let missedWorkoutDay = false;
                for (let i = 1; i < diffDays; i++) {
                    const missedDate = new Date(lastDate.getTime() + i * 24 * 60 * 60 * 1000);
                    const dayName = dayNames[missedDate.getDay()];
                    let isRestDay = false;
                    if (profile.rest_days && profile.rest_days.length > 0) {
                        isRestDay = profile.rest_days.includes(dayName);
                    }
                    else if (profile.custom_split) {
                        const split = profile.custom_split;
                        const todaysExercises = split[dayName];
                        if (!todaysExercises || (Array.isArray(todaysExercises) && todaysExercises.includes('Rest'))) {
                            isRestDay = true;
                        }
                    }
                    else {
                        isRestDay = false;
                    }
                    if (!isRestDay) {
                        missedWorkoutDay = true;
                        break;
                    }
                }
                if (missedWorkoutDay) {
                    newStreak = 1;
                }
                else {
                    newStreak += 1;
                }
            }
            else {
                newStreak = 1;
            }
        }
        else {
            newStreak = 1;
        }
        await this.prisma.user_profiles.update({
            where: { user_id: appUserId },
            data: {
                streak: newStreak,
                total_workouts: { increment: 1 }
            }
        });
    }
};
exports.MembersService = MembersService;
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_DAY_AT_MIDNIGHT),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], MembersService.prototype, "handleMidnightCheckInReset", null);
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_DAY_AT_MIDNIGHT),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], MembersService.prototype, "handleSubscriptionExpiry", null);
__decorate([
    (0, schedule_1.Cron)('59 23 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], MembersService.prototype, "handleDailyStreakCheck", null);
exports.MembersService = MembersService = MembersService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], MembersService);
//# sourceMappingURL=members.service.js.map