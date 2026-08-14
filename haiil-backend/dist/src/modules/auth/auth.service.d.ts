import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
export declare class AuthService {
    private readonly prisma;
    private readonly jwtService;
    private readonly eventEmitter;
    constructor(prisma: PrismaService, jwtService: JwtService, eventEmitter: EventEmitter2);
    signup(data: any): Promise<{
        access_token: string;
        admin: {
            id: string;
            gymName: string;
            email: string;
            hasPaid: boolean;
        };
    }>;
    login(data: any): Promise<{
        access_token: string;
        admin: {
            id: string;
            gymName: string;
            email: string;
            hasPaid: boolean;
        };
    }>;
    affiliateSignup(data: any): Promise<{
        access_token: string;
        user: {
            id: string;
            name: string;
            email: string;
        };
        affiliate: {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            appUserId: string;
            referralCode: string;
            totalEarnings: number;
            availableBalance: number;
            pendingBalance: number;
            paidAmount: number;
            totalClicks: number;
            totalReferrals: number;
            totalConversions: number;
        };
    }>;
    affiliateLogin(data: any): Promise<{
        access_token: string;
        user: {
            id: string;
            name: string;
            email: string;
        };
        affiliate: {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            appUserId: string;
            referralCode: string;
            totalEarnings: number;
            availableBalance: number;
            pendingBalance: number;
            paidAmount: number;
            totalClicks: number;
            totalReferrals: number;
            totalConversions: number;
        };
    }>;
    markPaid(adminId: string, tier?: string, price?: number): Promise<{
        success: boolean;
        hasPaid: boolean;
    }>;
    verifyPayment(adminId: string, txRef: string, tier?: string, price?: number): Promise<{
        success: boolean;
        hasPaid: boolean;
        message?: undefined;
    } | {
        success: boolean;
        message: string;
        hasPaid?: undefined;
    }>;
}
