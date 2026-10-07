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
    getRules(): Promise<{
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
    getMaterials(): Promise<{
        id: string;
        createdAt: Date;
        description: string | null;
        type: string;
        url: string;
        title: string;
        campaignId: string | null;
    }[]>;
    getMyDetails(appUserId: string): Promise<({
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
    requestWithdrawal(appUserId: string, body: {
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
}
export declare class AdminAffiliatesController {
    private readonly affiliatesService;
    constructor(affiliatesService: AffiliatesService);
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
    updateStatus(id: string, status: string): Promise<{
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
    getRules(): Promise<{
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
    createRule(body: any): Promise<{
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
    updateRule(id: string, body: any): Promise<{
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
    uploadMaterialFile(file: any): Promise<unknown>;
    getAllMaterials(): Promise<{
        id: string;
        createdAt: Date;
        description: string | null;
        type: string;
        url: string;
        title: string;
        campaignId: string | null;
    }[]>;
    createMaterial(body: any): Promise<{
        id: string;
        createdAt: Date;
        description: string | null;
        type: string;
        url: string;
        title: string;
        campaignId: string | null;
    }>;
    updateMaterial(id: string, body: any): Promise<{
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
