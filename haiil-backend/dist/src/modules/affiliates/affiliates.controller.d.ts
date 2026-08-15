import { AffiliatesService } from './affiliates.service';
export declare class AffiliatesController {
    private readonly affiliatesService;
    constructor(affiliatesService: AffiliatesService);
    register(appUserId: string): Promise<{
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
    getRules(): Promise<{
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
    getMaterials(): Promise<{
        id: string;
        createdAt: Date;
        campaignId: string | null;
        title: string;
        url: string;
        type: string;
        description: string | null;
    }[]>;
    getMyDetails(appUserId: string): Promise<({
        conversions: {
            id: string;
            status: string;
            type: string;
            affiliateId: string;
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
    requestWithdrawal(appUserId: string, body: {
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
}
export declare class AdminAffiliatesController {
    private readonly affiliatesService;
    constructor(affiliatesService: AffiliatesService);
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
    updateStatus(id: string, status: string): Promise<{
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
    getRules(): Promise<{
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
    createRule(body: any): Promise<{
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
    updateRule(id: string, body: any): Promise<{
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
    uploadMaterialFile(file: any): Promise<unknown>;
    getAllMaterials(): Promise<{
        id: string;
        createdAt: Date;
        campaignId: string | null;
        title: string;
        url: string;
        type: string;
        description: string | null;
    }[]>;
    createMaterial(body: any): Promise<{
        id: string;
        createdAt: Date;
        campaignId: string | null;
        title: string;
        url: string;
        type: string;
        description: string | null;
    }>;
    updateMaterial(id: string, body: any): Promise<{
        id: string;
        createdAt: Date;
        campaignId: string | null;
        title: string;
        url: string;
        type: string;
        description: string | null;
    }>;
    deleteMaterial(id: string): Promise<{
        id: string;
        createdAt: Date;
        campaignId: string | null;
        title: string;
        url: string;
        type: string;
        description: string | null;
    }>;
}
