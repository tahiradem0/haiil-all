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
    getMyDetails(appUserId: string): Promise<({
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
}
