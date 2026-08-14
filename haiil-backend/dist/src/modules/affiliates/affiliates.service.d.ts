import { PrismaService } from '../../prisma.service';
export declare class AffiliatesService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    registerAffiliate(appUserId: string): Promise<{
        success: boolean;
        message: string;
        data?: undefined;
    } | {
        success: boolean;
        data: {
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
        message?: undefined;
    }>;
    getAffiliateDetails(appUserId: string): Promise<({
        conversions: {
            id: string;
            type: string;
            status: string;
            entityId: string;
            timestamp: Date;
            affiliateId: string;
        }[];
        commissions: {
            id: string;
            amount: number;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            affiliateId: string;
            ruleApplied: string | null;
            conversionId: string;
        }[];
        withdrawals: {
            id: string;
            amount: number;
            status: string;
            method: string;
            affiliateId: string;
            accountInfo: string;
            adminNotes: string | null;
            requestedAt: Date;
            processedAt: Date | null;
        }[];
    } & {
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
    }) | null>;
    getAllAffiliates(): Promise<({
        appUser: {
            name: string;
            email: string;
            phone: string | null;
        };
    } & {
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
    })[]>;
    getCommissionRules(): Promise<{
        id: string;
        createdAt: Date;
        name: string;
        updatedAt: Date;
        targetType: string;
        targetId: string | null;
        commissionType: string;
        commissionValue: number;
        isActive: boolean;
    }[]>;
    createCommissionRule(data: any): Promise<{
        id: string;
        createdAt: Date;
        name: string;
        updatedAt: Date;
        targetType: string;
        targetId: string | null;
        commissionType: string;
        commissionValue: number;
        isActive: boolean;
    }>;
    updateAffiliateStatus(id: string, status: string): Promise<{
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
    }>;
}
