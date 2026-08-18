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
    getRules(): Promise<{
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
    getMaterials(): Promise<{
        id: string;
        type: string;
        createdAt: Date;
        description: string | null;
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
            requestedAt: Date;
            affiliateId: string;
            accountInfo: string;
            adminNotes: string | null;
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
    requestWithdrawal(appUserId: string, body: {
        amount: number;
        method: string;
        accountInfo: string;
    }): Promise<{
        id: string;
        amount: number;
        status: string;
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
            name: string;
            email: string;
            phone: string | null;
        };
        withdrawals: {
            id: string;
            amount: number;
            status: string;
            method: string;
            requestedAt: Date;
            affiliateId: string;
            accountInfo: string;
            adminNotes: string | null;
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
    updateStatus(id: string, status: string): Promise<{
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
    getRules(): Promise<{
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
    createRule(body: any): Promise<{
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
    updateRule(id: string, body: any): Promise<{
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
        requestedAt: Date;
        affiliateId: string;
        accountInfo: string;
        adminNotes: string | null;
        processedAt: Date | null;
    })[]>;
    processWithdrawal(id: string, status: string): Promise<{
        id: string;
        amount: number;
        status: string;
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
        type: string;
        createdAt: Date;
        description: string | null;
        url: string;
        title: string;
        campaignId: string | null;
    }[]>;
    createMaterial(body: any): Promise<{
        id: string;
        type: string;
        createdAt: Date;
        description: string | null;
        url: string;
        title: string;
        campaignId: string | null;
    }>;
    updateMaterial(id: string, body: any): Promise<{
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
