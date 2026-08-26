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
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const prisma_service_1 = require("../../prisma.service");
const bcrypt = __importStar(require("bcryptjs"));
const event_emitter_1 = require("@nestjs/event-emitter");
let AuthService = class AuthService {
    prisma;
    jwtService;
    eventEmitter;
    constructor(prisma, jwtService, eventEmitter) {
        this.prisma = prisma;
        this.jwtService = jwtService;
        this.eventEmitter = eventEmitter;
    }
    async signup(data) {
        const existing = await this.prisma.gymAdmin.findUnique({
            where: { email: data.email },
        });
        if (existing) {
            throw new common_1.ConflictException('Email already in use');
        }
        const hashedPassword = await bcrypt.hash(data.password, 10);
        const admin = await this.prisma.gymAdmin.create({
            data: {
                gymName: data.gymName,
                email: data.email,
                phone: data.phone,
                address: data.address,
                password: hashedPassword,
                hasPaid: false,
                referralCode: data.referralCode,
            },
        });
        const payload = { sub: admin.id, email: admin.email, hasPaid: admin.hasPaid };
        return {
            access_token: this.jwtService.sign(payload),
            admin: {
                id: admin.id,
                gymName: admin.gymName,
                email: admin.email,
                hasPaid: admin.hasPaid
            }
        };
    }
    async login(data) {
        const admin = await this.prisma.gymAdmin.findUnique({
            where: { email: data.email },
        });
        if (!admin) {
            throw new common_1.UnauthorizedException('Invalid credentials');
        }
        const isMatch = await bcrypt.compare(data.password, admin.password);
        if (!isMatch) {
            throw new common_1.UnauthorizedException('Invalid credentials');
        }
        const payload = { sub: admin.id, email: admin.email, hasPaid: admin.hasPaid };
        return {
            access_token: this.jwtService.sign(payload),
            admin: {
                id: admin.id,
                gymName: admin.gymName,
                email: admin.email,
                hasPaid: admin.hasPaid
            }
        };
    }
    async affiliateSignup(data) {
        const existingUser = await this.prisma.app_users.findUnique({
            where: { email: data.email },
        });
        if (existingUser) {
            throw new common_1.ConflictException('Email already in use');
        }
        const hashedPassword = await bcrypt.hash(data.password, 10);
        const user = await this.prisma.app_users.create({
            data: {
                name: `${data.firstName} ${data.lastName}`,
                email: data.email,
                phone: data.phone,
                password_hash: hashedPassword,
            },
        });
        const referralCode = 'HAIIL-' + Math.random().toString(36).substring(2, 8).toUpperCase();
        const affiliate = await this.prisma.affiliate.create({
            data: {
                appUserId: user.user_id,
                referralCode,
                status: 'Active'
            }
        });
        const payload = { sub: user.user_id, email: user.email, role: 'affiliate' };
        return {
            access_token: this.jwtService.sign(payload),
            user: {
                id: user.user_id,
                name: user.name,
                email: user.email,
            },
            affiliate
        };
    }
    async affiliateLogin(data) {
        const user = await this.prisma.app_users.findUnique({
            where: { email: data.email },
            include: { affiliate: true }
        });
        if (!user) {
            throw new common_1.UnauthorizedException('Invalid credentials');
        }
        const isMatch = await bcrypt.compare(data.password, user.password_hash);
        if (!isMatch) {
            throw new common_1.UnauthorizedException('Invalid credentials');
        }
        if (!user.affiliate) {
            throw new common_1.UnauthorizedException('User is not registered as an affiliate');
        }
        const payload = { sub: user.user_id, email: user.email, role: 'affiliate' };
        return {
            access_token: this.jwtService.sign(payload),
            user: {
                id: user.user_id,
                name: user.name,
                email: user.email,
            },
            affiliate: user.affiliate
        };
    }
    async markPaid(adminId, tier, price) {
        const existing = await this.prisma.gymAdmin.findUnique({
            where: { id: adminId },
        });
        if (!existing) {
            throw new common_1.UnauthorizedException('Admin account not found. Please log out and sign in again.');
        }
        const now = new Date();
        const updateData = { hasPaid: true, subscriptionPaidAt: now };
        if (tier)
            updateData.subscriptionTier = tier;
        if (price !== undefined)
            updateData.subscriptionPrice = price;
        const admin = await this.prisma.gymAdmin.update({
            where: { id: adminId },
            data: updateData,
        });
        await this.prisma.gymTransaction.create({
            data: {
                gymId: adminId,
                amount: price || admin.subscriptionPrice || 0,
                currency: 'USD',
                type: 'subscription',
                status: 'completed',
            }
        });
        this.eventEmitter.emit('gym.registered', {
            gymId: adminId,
            referralCode: admin.referralCode
        });
        return { success: true, hasPaid: admin.hasPaid };
    }
    async verifyPayment(adminId, txRef, tier, price) {
        const CHAPA_URL = `https://api.chapa.co/v1/transaction/verify/${txRef}`;
        const modeSetting = await this.prisma.systemSetting.findUnique({ where: { key: 'CHAPA_MODE' } });
        const isLive = modeSetting?.value === 'live';
        const rawKey = isLive ? process.env.CHAPA_LIVE_SECRET_KEY : process.env.CHAPA_SECRET_KEY;
        const CHAPA_KEY = (rawKey || '').replace(/"/g, '');
        try {
            const response = await fetch(CHAPA_URL, {
                method: "GET",
                headers: {
                    "Authorization": `Bearer ${CHAPA_KEY}`
                }
            });
            const data = await response.json();
            console.log('Chapa verification response for txRef', txRef, ':', JSON.stringify(data, null, 2));
            if (data.status === 'success') {
                const now = new Date();
                const updateData = { hasPaid: true, subscriptionPaidAt: now };
                if (tier)
                    updateData.subscriptionTier = tier;
                if (price !== undefined)
                    updateData.subscriptionPrice = price;
                const admin = await this.prisma.gymAdmin.update({
                    where: { id: adminId },
                    data: updateData,
                });
                await this.prisma.gymTransaction.create({
                    data: {
                        gymId: adminId,
                        amount: price || admin.subscriptionPrice || 0,
                        currency: 'ETB',
                        type: 'subscription',
                        status: 'completed',
                    }
                });
                this.eventEmitter.emit('gym.registered', {
                    gymId: adminId,
                    referralCode: admin.referralCode
                });
                return { success: true, hasPaid: admin.hasPaid };
            }
            return { success: false, message: 'Payment verification failed' };
        }
        catch (error) {
            console.error('Chapa verification error:', error);
            return { success: false, message: 'Error communicating with payment gateway' };
        }
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        jwt_1.JwtService,
        event_emitter_1.EventEmitter2])
], AuthService);
//# sourceMappingURL=auth.service.js.map