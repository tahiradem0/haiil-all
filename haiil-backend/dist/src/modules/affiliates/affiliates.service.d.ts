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
            affiliateId: string;
            entityId: string;
            timestamp: Date;
        }[];
        commissions: {
            id: string;
            amount: number;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            affiliateId: string;
            conversionId: string;
            ruleApplied: string | null;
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
    updateCommissionRule(id: string, data: any): Promise<{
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
    requestWithdrawal(appUserId: string, data: {
        amount: number;
        method: string;
        accountInfo: string;
    }): Promise<{
        id: string;
        amount: number;
        status: string;
        method: string;
        affiliateId: string;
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
    } & {
        id: string;
        amount: number;
        status: string;
        method: string;
        affiliateId: string;
        accountInfo: string;
        adminNotes: string | null;
        requestedAt: Date;
        processedAt: Date | null;
    })[]>;
    processWithdrawal(id: string, status: string): Promise<{
        id: string;
        amount: number;
        status: string;
        method: string;
        affiliateId: string;
        accountInfo: string;
        adminNotes: string | null;
        requestedAt: Date;
        processedAt: Date | null;
    } | undefined>;
    getAllMaterials(): Promise<{
        id: string;
        type: string;
        createdAt: Date;
        description: string | null;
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
        type: string;
        createdAt: Date;
        description: string | null;
        url: string;
        title: string;
        campaignId: string | null;
    }>;
    updateMaterial(id: string, data: any): Promise<{
        id: string;
        type: string;
        createdAt: Date;
        description: string | null;
        url: string;
        title: string;
        campaignId: string | null;
    }>;
    deleteMaterial(id: string): Promise<{
        id: string;
        type: string;
        createdAt: Date;
        description: string | null;
        url: string;
        title: string;
        campaignId: string | null;
    }>;
}
