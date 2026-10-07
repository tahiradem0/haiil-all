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
            referralCode: string;
            createdAt: Date;
            updatedAt: Date;
            status: string;
            appUserId: string;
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
            affiliateId: string;
            entityId: string;
            timestamp: Date;
        }[];
        commissions: {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            status: string;
            amount: number;
            affiliateId: string;
            conversionId: string;
            ruleApplied: string | null;
        }[];
        withdrawals: {
            id: string;
            status: string;
            amount: number;
            method: string;
            requestedAt: Date;
            affiliateId: string;
            accountInfo: string;
            adminNotes: string | null;
            processedAt: Date | null;
        }[];
    } & {
        id: string;
        referralCode: string;
        createdAt: Date;
        updatedAt: Date;
        status: string;
        appUserId: string;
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
            email: string;
            phone: string | null;
            name: string;
        };
        withdrawals: {
            id: string;
            status: string;
            amount: number;
            method: string;
            requestedAt: Date;
            affiliateId: string;
            accountInfo: string;
            adminNotes: string | null;
            processedAt: Date | null;
        }[];
    } & {
        id: string;
        referralCode: string;
        createdAt: Date;
        updatedAt: Date;
        status: string;
        appUserId: string;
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
        updatedAt: Date;
        name: string;
        isActive: boolean;
        targetType: string;
        targetId: string | null;
        commissionType: string;
        commissionValue: number;
    }[]>;
    createCommissionRule(data: any): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        name: string;
        isActive: boolean;
        targetType: string;
        targetId: string | null;
        commissionType: string;
        commissionValue: number;
    }>;
    updateCommissionRule(id: string, data: any): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        name: string;
        isActive: boolean;
        targetType: string;
        targetId: string | null;
        commissionType: string;
        commissionValue: number;
    }>;
    updateAffiliateStatus(id: string, status: string): Promise<{
        id: string;
        referralCode: string;
        createdAt: Date;
        updatedAt: Date;
        status: string;
        appUserId: string;
        totalEarnings: number;
        availableBalance: number;
        pendingBalance: number;
        paidAmount: number;
        totalClicks: number;
        totalReferrals: number;
        totalConversions: number;
    }>;
    requestWithdrawal(appUserId: string, data: {
        amount: number;
        method: string;
        accountInfo: string;
    }): Promise<{
        id: string;
        status: string;
        amount: number;
        method: string;
        requestedAt: Date;
        affiliateId: string;
        accountInfo: string;
        adminNotes: string | null;
        processedAt: Date | null;
    }>;
    getAllWithdrawals(): Promise<({
        affiliate: {
            appUser: {
                email: string;
                phone: string | null;
                name: string;
            };
        } & {
            id: string;
            referralCode: string;
            createdAt: Date;
            updatedAt: Date;
            status: string;
            appUserId: string;
            totalEarnings: number;
            availableBalance: number;
            pendingBalance: number;
            paidAmount: number;
            totalClicks: number;
            totalReferrals: number;
            totalConversions: number;
        };
    } & {
        id: string;
        status: string;
        amount: number;
        method: string;
        requestedAt: Date;
        affiliateId: string;
        accountInfo: string;
        adminNotes: string | null;
        processedAt: Date | null;
    })[]>;
    processWithdrawal(id: string, status: string): Promise<{
        id: string;
        status: string;
        amount: number;
        method: string;
        requestedAt: Date;
        affiliateId: string;
        accountInfo: string;
        adminNotes: string | null;
        processedAt: Date | null;
    } | undefined>;
    getAllMaterials(): Promise<{
        id: string;
        createdAt: Date;
        description: string | null;
        type: string;
        url: string;
        title: string;
        campaignId: string | null;
    }[]>;
    createMaterial(data: {
        title: string;
        url: string;
        type: string;
        description?: string;
    }): Promise<{
        id: string;
        createdAt: Date;
        description: string | null;
        type: string;
        url: string;
        title: string;
        campaignId: string | null;
    }>;
    updateMaterial(id: string, data: any): Promise<{
        id: string;
        createdAt: Date;
        description: string | null;
        type: string;
        url: string;
        title: string;
        campaignId: string | null;
    }>;
    deleteMaterial(id: string): Promise<{
        id: string;
        createdAt: Date;
        description: string | null;
        type: string;
        url: string;
        title: string;
        campaignId: string | null;
    }>;
}
