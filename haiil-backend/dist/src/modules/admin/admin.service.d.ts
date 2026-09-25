import { OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
export declare class AdminService implements OnModuleInit {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    onModuleInit(): Promise<void>;
    seedSystemEquipment(): Promise<void>;
    getSystemSetting(key: string): Promise<string | null>;
    updateSystemSetting(key: string, value: string): Promise<{
        updatedAt: Date;
        key: string;
        value: string;
    }>;
    getAllGyms(): Promise<{
        id: string;
        _count: {
            members: number;
        };
        email: string;
        phone: string;
        gymName: string;
        address: string;
        hasPaid: boolean;
        maxCapacity: number;
        openingTime: string;
        closingTime: string;
        logoUrl: string | null;
        gallery: string[];
        additionalPhones: string[];
        additionalEmails: string[];
        latitude: number | null;
        longitude: number | null;
        haiilRating: number | null;
        plans: {
            id: string;
            gymId: string;
            currency: string;
            createdAt: Date;
            name: string;
            updatedAt: Date;
            duration: string;
            active: boolean;
            price: number;
            features: string[];
        }[];
    }[]>;
    getGymOsStats(): Promise<{
        tenants: {
            active: number;
            total: number;
        };
        members: {
            total: number;
            growth: number;
        };
        revenue: {
            mrr: number;
            growthPercent: number;
            topGym: string;
        };
        system: {
            uptime: number;
        };
        payments: {
            totalCollected: number;
            todaysTxns: number;
            pending: number;
            growthPercent: number;
        };
        charts: {
            revenueByGym: {
                name: string;
                revenue: number;
            }[];
            monthlyGrowth: any[];
        };
        lists: {
            gymTenants: {
                id: string;
                originalId: string;
                name: string;
                location: string;
                plan: string;
                members: number;
                revenue: number;
                status: string;
                admins: string[];
                uptime: number;
                lastLogin: string;
                modules: string[];
                haiilRating: number;
            }[];
            gymAdmins: {
                id: string;
                name: string;
                email: string;
                gym: string;
                role: string;
                status: string;
                lastActive: string;
            }[];
            equipment: {
                id: string;
                name: string;
                gym: string;
                condition: string;
                lastMaint: string;
                status: string;
            }[];
            payments: {
                id: string;
                gym: string;
                type: string;
                member: string;
                amount: string;
                status: string;
                date: string;
            }[];
            attendance: {
                id: string;
                memberName: string;
                gymName: string;
                status: string;
                method: string;
                time: string;
                isAppUser: boolean;
            }[];
        };
    }>;
    getDashboardStats(): Promise<{
        activeGyms: number;
        totalGyms: number;
        totalAppUsers: number;
        mrr: number;
        gmv: number;
        orders: number;
        deliveryCenters: number;
        foodOrders: number;
        charts: {
            apiUsage: {
                h: string;
                gym: number;
                app: number;
                market: number;
            }[];
            revenueFlow: {
                day: string;
                income: number;
                outcome: number;
            }[];
            marketPie: {
                name: string;
                value: number;
                color: string;
            }[];
            activeNow: {
                gym: string;
                users: number;
                capacity: number;
            }[];
            recentTx: {
                id: string;
                type: string;
                user: string;
                amount: string;
                status: string;
                time: string;
            }[];
        };
    }>;
    getUsersAppStats(): Promise<{
        totalUsers: number;
        activeUsers: number;
        growthPercent: number;
        thisMonthGrowth: number;
        latestAppPercent: number;
        dau: number;
        charts: {
            userGrowth: any[];
            platformPie: {
                name: string;
                value: number;
                color: string;
            }[];
        };
        userRegistry: {
            id: string;
            name: string;
            email: string;
            appVer: string;
            gym: string;
            timeSpent: string;
            status: string;
        }[];
    }>;
    getGymEquipment(gymId: string): Promise<{
        id: string;
        name: string;
        category: string;
        status: string;
        busyStatus: string;
        lastMaint: string;
        maintenanceLogs: never[];
        price: string;
        img: string;
        quantity: number;
    }[]>;
    addGymEquipment(gymId: string, body: any): Promise<{
        success: boolean;
    }>;
    updateEquipmentStatus(id: string, body: any): Promise<{
        id: string;
        gymId: string;
        status: string;
        name: string;
        quantity: number;
        category: string;
        lastMaintained: Date | null;
        price: string | null;
        img: string | null;
    }>;
    deleteEquipment(id: string): Promise<{
        id: string;
        gymId: string;
        status: string;
        name: string;
        quantity: number;
        category: string;
        lastMaintained: Date | null;
        price: string | null;
        img: string | null;
    }>;
    seedIronFitness(): Promise<{
        success: boolean;
        message: string;
    } | {
        success: boolean;
        message?: undefined;
    }>;
    getSystemEquipment(): Promise<{
        id: string;
        createdAt: Date;
        name: string;
        updatedAt: Date;
        category: string;
        img: string | null;
    }[]>;
    addSystemEquipment(body: any): Promise<{
        id: string;
        createdAt: Date;
        name: string;
        updatedAt: Date;
        category: string;
        img: string | null;
    }>;
    deleteSystemEquipment(id: string): Promise<{
        id: string;
        createdAt: Date;
        name: string;
        updatedAt: Date;
        category: string;
        img: string | null;
    }>;
    getEquipmentRequestsByGym(gymId: string): Promise<{
        id: string;
        gymId: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        category: string;
        machineName: string;
        notes: string | null;
        hasImage: boolean;
        submittedDate: Date;
    }[]>;
    getAllEquipmentRequests(): Promise<({
        gym: {
            gymName: string;
        };
    } & {
        id: string;
        gymId: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        category: string;
        machineName: string;
        notes: string | null;
        hasImage: boolean;
        submittedDate: Date;
    })[]>;
    createEquipmentRequest(gymId: string, body: any): Promise<{
        id: string;
        gymId: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        category: string;
        machineName: string;
        notes: string | null;
        hasImage: boolean;
        submittedDate: Date;
    }>;
    updateEquipmentRequestStatus(id: string, status: string): Promise<{
        id: string;
        gymId: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        category: string;
        machineName: string;
        notes: string | null;
        hasImage: boolean;
        submittedDate: Date;
    }>;
    rateGym(gymId: string, rating: number): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        email: string;
        phone: string;
        gymName: string;
        address: string;
        password: string;
        hasPaid: boolean;
        maxCapacity: number;
        openingTime: string;
        closingTime: string;
        subscriptionTier: string | null;
        subscriptionPrice: number | null;
        subscriptionPaidAt: Date | null;
        logoUrl: string | null;
        gallery: string[];
        additionalPhones: string[];
        additionalEmails: string[];
        latitude: number | null;
        longitude: number | null;
        haiilRating: number | null;
        referralCode: string | null;
    }>;
    deleteGym(gymId: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        email: string;
        phone: string;
        gymName: string;
        address: string;
        password: string;
        hasPaid: boolean;
        maxCapacity: number;
        openingTime: string;
        closingTime: string;
        subscriptionTier: string | null;
        subscriptionPrice: number | null;
        subscriptionPaidAt: Date | null;
        logoUrl: string | null;
        gallery: string[];
        additionalPhones: string[];
        additionalEmails: string[];
        latitude: number | null;
        longitude: number | null;
        haiilRating: number | null;
        referralCode: string | null;
    }>;
    getUserEcosystemProfile(userId: string): Promise<{
        workoutChart: {
            d: string;
            v: number;
        }[];
        marketplaceSpend: number;
        recentActivity: {
            type: any;
            title: any;
            time: string;
        }[];
    }>;
}
