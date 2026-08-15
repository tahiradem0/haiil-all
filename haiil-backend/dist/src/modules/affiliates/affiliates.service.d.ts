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
            status: string;
            totalEarnings: number;
            availableBalance: number;
            pendingBalance: number;
            paidAmount: number;
            totalClicks: number;
            totalReferrals: number;
            totalConversions: number;
            createdAt: Date;
            updatedAt: Date;
            appUserId: string;
        };
        message?: undefined;
    }>;
    getAffiliateDetails(appUserId: string): Promise<({
        conversions: {
            id: string;
            status: string;
            affiliateId: string;
            type: string;
            entityId: string;
            timestamp: Date;
        }[];
        commissions: {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            affiliateId: string;
            conversionId: string;
            amount: number;
            ruleApplied: string | null;
        }[];
        withdrawals: {
            id: string;
            status: string;
            affiliateId: string;
            amount: number;
            method: string;
            accountInfo: string;
            adminNotes: string | null;
            requestedAt: Date;
            processedAt: Date | null;
        }[];
    } & {
        id: string;
        referralCode: string;
        status: string;
        totalEarnings: number;
        availableBalance: number;
        pendingBalance: number;
        paidAmount: number;
        totalClicks: number;
        totalReferrals: number;
        totalConversions: number;
        createdAt: Date;
        updatedAt: Date;
        appUserId: string;
    }) | null>;
    getAllAffiliates(): Promise<({
        appUser: {
            name: string;
            email: string;
            phone: string | null;
        };
        withdrawals: {
            id: string;
            status: string;
            affiliateId: string;
            amount: number;
            method: string;
            accountInfo: string;
            adminNotes: string | null;
            requestedAt: Date;
            processedAt: Date | null;
        }[];
    } & {
        id: string;
        referralCode: string;
        status: string;
        totalEarnings: number;
        availableBalance: number;
        pendingBalance: number;
        paidAmount: number;
        totalClicks: number;
        totalReferrals: number;
        totalConversions: number;
        createdAt: Date;
        updatedAt: Date;
        appUserId: string;
    })[]>;
    getCommissionRules(): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        name: string;
        targetType: string;
        targetId: string | null;
        commissionType: string;
        commissionValue: number;
        isActive: boolean;
    }[]>;
    createCommissionRule(data: any): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        name: string;
        targetType: string;
        targetId: string | null;
        commissionType: string;
        commissionValue: number;
        isActive: boolean;
    }>;
    updateCommissionRule(id: string, data: any): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        name: string;
        targetType: string;
        targetId: string | null;
        commissionType: string;
        commissionValue: number;
        isActive: boolean;
    }>;
    updateAffiliateStatus(id: string, status: string): Promise<{
        id: string;
        referralCode: string;
        status: string;
        totalEarnings: number;
        availableBalance: number;
        pendingBalance: number;
        paidAmount: number;
        totalClicks: number;
        totalReferrals: number;
        totalConversions: number;
        createdAt: Date;
        updatedAt: Date;
        appUserId: string;
    }>;
    requestWithdrawal(appUserId: string, data: {
        amount: number;
        method: string;
        accountInfo: string;
    }): Promise<{
        id: string;
        status: string;
        affiliateId: string;
        amount: number;
        method: string;
        accountInfo: string;
        adminNotes: string | null;
        requestedAt: Date;
        processedAt: Date | null;
    }>;
    getAllWithdrawals(): Promise<({
        affiliate: {
            appUser: {
                name: string;
                email: string;
                phone: string | null;
            };
        } & {
            id: string;
            referralCode: string;
            status: string;
            totalEarnings: number;
            availableBalance: number;
            pendingBalance: number;
            paidAmount: number;
            totalClicks: number;
            totalReferrals: number;
            totalConversions: number;
            createdAt: Date;
            updatedAt: Date;
            appUserId: string;
        };
    } & {
        id: string;
        status: string;
        affiliateId: string;
        amount: number;
        method: string;
        accountInfo: string;
        adminNotes: string | null;
        requestedAt: Date;
        processedAt: Date | null;
    })[]>;
    processWithdrawal(id: string, status: string): Promise<{
        id: string;
        status: string;
        affiliateId: string;
        amount: number;
        method: string;
        accountInfo: string;
        adminNotes: string | null;
        requestedAt: Date;
        processedAt: Date | null;
    } | undefined>;
    getAllMaterials(): Promise<{
        id: string;
        createdAt: Date;
        type: string;
        campaignId: string | null;
        title: string;
        url: string;
        description: string | null;
    }[]>;
    createMaterial(data: {
        title: string;
        url: string;
        type: string;
        description?: string;
    }): Promise<{
        id: string;
        createdAt: Date;
        type: string;
        campaignId: string | null;
        title: string;
        url: string;
        description: string | null;
    }>;
    updateMaterial(id: string, data: any): Promise<{
        id: string;
        createdAt: Date;
        type: string;
        campaignId: string | null;
        title: string;
        url: string;
        description: string | null;
    }>;
    deleteMaterial(id: string): Promise<{
        id: string;
        createdAt: Date;
        type: string;
        campaignId: string | null;
        title: string;
        url: string;
        description: string | null;
    }>;
}
