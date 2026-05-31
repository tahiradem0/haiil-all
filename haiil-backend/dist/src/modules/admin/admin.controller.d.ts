import { AdminService } from './admin.service';
export declare class AdminController {
    private readonly adminService;
    constructor(adminService: AdminService);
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
        charts: {
            revenueByGym: {
                name: string;
                revenue: number;
            }[];
        };
        lists: {
            gymTenants: {
                id: string;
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
}
