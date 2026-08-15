import { AdminService } from './admin.service';
export declare class AdminController {
    private readonly adminService;
    constructor(adminService: AdminService);
    superLogin(body: any): {
        access_token: string;
        success: boolean;
    };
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
        };
    }>;
    getAllGyms(): Promise<{
        hasPaid: boolean;
        id: string;
        gymName: string;
        email: string;
        phone: string;
        address: string;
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
        _count: {
            members: number;
        };
    }[]>;
    rateGym(gymId: string, rating: number): Promise<{
        hasPaid: boolean;
        id: string;
        createdAt: Date;
        gymName: string;
        email: string;
        phone: string;
        address: string;
        password: string;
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
        updatedAt: Date;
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
        category: string;
        lastMaintained: Date | null;
        price: string | null;
        img: string | null;
        quantity: number;
    }>;
    deleteEquipment(id: string): Promise<{
        id: string;
        gymId: string;
        status: string;
        name: string;
        category: string;
        lastMaintained: Date | null;
        price: string | null;
        img: string | null;
        quantity: number;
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
    deleteGym(id: string): Promise<{
        hasPaid: boolean;
        id: string;
        createdAt: Date;
        gymName: string;
        email: string;
        phone: string;
        address: string;
        password: string;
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
        updatedAt: Date;
    }>;
}
