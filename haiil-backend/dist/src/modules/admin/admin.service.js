"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma.service");
let AdminService = class AdminService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getGymOsStats() {
        const totalTenants = await this.prisma.gymAdmin.count();
        const activeTenants = await this.prisma.gymAdmin.count({ where: { hasPaid: true } });
        const totalMembers = await this.prisma.gymMember.count();
        const newMembersThisMonth = await this.prisma.gymMember.count({
            where: {
                joinDate: {
                    gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1)
                }
            }
        });
        const totalEquipment = await this.prisma.gymEquipment.count();
        const thisMonthTransactions = await this.prisma.gymTransaction.findMany({
            where: {
                type: 'subscription',
                status: 'completed',
                createdAt: {
                    gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1)
                }
            }
        });
        const platformMrr = thisMonthTransactions.reduce((sum, t) => sum + t.amount, 0);
        const gymsWithTransactions = await this.prisma.gymAdmin.findMany({
            include: {
                transactions: {
                    where: {
                        type: 'subscription',
                        status: 'completed',
                        createdAt: {
                            gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1)
                        }
                    }
                }
            },
            take: 6
        });
        const revenueByGym = gymsWithTransactions.map(gym => ({
            name: gym.gymName.split(' ')[0],
            revenue: gym.transactions.reduce((sum, t) => sum + t.amount, 0)
        }));
        revenueByGym.sort((a, b) => b.revenue - a.revenue);
        const topGym = revenueByGym.length > 0 ? revenueByGym[0].name : 'N/A';
        const tenantsQuery = await this.prisma.gymAdmin.findMany({
            include: {
                _count: { select: { members: true, equipments: true } },
                transactions: { where: { status: 'completed' } }
            },
            take: 50,
            orderBy: { createdAt: 'desc' }
        });
        const gymTenantsList = tenantsQuery.map(t => ({
            id: t.id.substring(0, 8),
            name: t.gymName,
            location: t.address,
            plan: t.hasPaid ? 'Premium' : 'Basic',
            members: t._count.members,
            revenue: t.transactions.reduce((sum, txn) => sum + txn.amount, 0),
            status: t.hasPaid ? 'active' : 'pending',
            admins: [t.email],
            uptime: 99.8,
            lastLogin: 'Active',
            modules: ['Members', 'Payments', 'Equipment', 'Analytics']
        }));
        const gymAdminsList = await this.prisma.gymAdmin.findMany({
            select: { id: true, gymName: true, email: true },
            take: 50
        }).then(admins => admins.map(a => ({
            id: a.id.substring(0, 8),
            name: a.gymName + ' Admin',
            email: a.email,
            gym: a.gymName,
            role: 'Owner',
            status: 'online',
            lastActive: 'Today'
        })));
        const equipmentList = await this.prisma.gymEquipment.findMany({
            include: { gym: { select: { gymName: true } } },
            orderBy: { lastMaintained: 'desc' },
            take: 50
        }).then(eqs => eqs.map(e => ({
            id: e.id.substring(0, 8),
            name: e.name,
            gym: e.gym.gymName,
            condition: e.status === 'active' ? 'Good' : e.status === 'maintenance' ? 'Fair' : 'Poor',
            lastMaint: e.lastMaintained ? e.lastMaintained.toLocaleDateString() : 'Never',
            status: e.status
        })));
        const paymentsList = await this.prisma.gymTransaction.findMany({
            include: { gym: { select: { gymName: true } } },
            orderBy: { createdAt: 'desc' },
            take: 50
        }).then(txns => txns.map(t => ({
            id: t.id.substring(0, 8),
            gym: t.gym.gymName,
            type: t.type,
            member: 'Tenant',
            amount: `+${t.amount.toLocaleString()}`,
            status: t.status === 'completed' ? 'success' : 'pending',
            date: t.createdAt.toLocaleDateString()
        })));
        return {
            tenants: {
                active: activeTenants,
                total: totalTenants
            },
            members: {
                total: totalMembers,
                growth: newMembersThisMonth
            },
            revenue: {
                mrr: platformMrr,
                growthPercent: 8,
                topGym: topGym
            },
            system: {
                uptime: 99.2
            },
            charts: {
                revenueByGym: revenueByGym
            },
            lists: {
                gymTenants: gymTenantsList,
                gymAdmins: gymAdminsList,
                equipment: equipmentList,
                payments: paymentsList
            }
        };
    }
    async getDashboardStats() {
        const totalGyms = await this.prisma.gymAdmin.count();
        const activeGyms = await this.prisma.gymAdmin.count({ where: { hasPaid: true } });
        const totalAppUsers = await this.prisma.app_users.count();
        const transactions = await this.prisma.gymTransaction.findMany({
            where: { status: 'completed' }
        });
        const mrr = transactions.reduce((sum, t) => sum + t.amount, 0);
        return {
            activeGyms,
            totalGyms,
            totalAppUsers,
            mrr,
            gmv: 7878000,
            orders: 132,
            deliveryCenters: 24,
            foodOrders: 2847,
            charts: {
                apiUsage: [
                    { h: '00', gym: 120, app: 340, market: 80 }, { h: '02', gym: 80, app: 200, market: 40 },
                    { h: '04', gym: 60, app: 150, market: 30 }, { h: '06', gym: 200, app: 480, market: 120 },
                    { h: '08', gym: 520, app: 1200, market: 380 }, { h: '10', gym: 680, app: 1540, market: 520 },
                    { h: '12', gym: 740, app: 1820, market: 610 }, { h: '14', gym: 700, app: 1700, market: 580 },
                    { h: '16', gym: 820, app: 2000, market: 640 }, { h: '18', gym: 900, app: 2200, market: 700 },
                    { h: '20', gym: 760, app: 1900, market: 580 }, { h: '22', gym: 400, app: 1100, market: 310 },
                ],
                revenueFlow: [
                    { day: 'Mon', income: 42000, outcome: 18000 }, { day: 'Tue', income: 55000, outcome: 22000 },
                    { day: 'Wed', income: 38000, outcome: 15000 }, { day: 'Thu', income: 67000, outcome: 28000 },
                    { day: 'Fri', income: 81000, outcome: 34000 }, { day: 'Sat', income: 94000, outcome: 39000 },
                    { day: 'Sun', income: 72000, outcome: 30000 },
                ],
                marketPie: [
                    { name: 'Supplements', value: 42, color: '#7C3AED' }, { name: 'Equipment', value: 28, color: '#10B981' },
                    { name: 'Apparel', value: 18, color: '#F59E0B' }, { name: 'Food', value: 12, color: '#EC4899' },
                ],
                activeNow: [
                    { gym: 'Iron Wolf Fitness', users: 34, capacity: 120 }, { gym: 'FitZone Addis', users: 18, capacity: 80 },
                    { gym: 'Alpha Gym', users: 52, capacity: 100 }, { gym: 'Power House Gym', users: 9, capacity: 60 },
                ],
                recentTx: [
                    { id: 'TXN-8841', type: 'Gym Sub', user: 'Iron Wolf Fitness', amount: '+3,000', status: 'success', time: '2m' },
                    { id: 'TXN-8840', type: 'Market Sale', user: 'Tahir Adem', amount: '+850', status: 'success', time: '8m' },
                    { id: 'TXN-8839', type: 'Payout', user: 'NutriKitchen', amount: '-12,500', status: 'warning', time: '15m' },
                    { id: 'TXN-8838', type: 'Failed', user: 'Meron Tsegaye', amount: '450', status: 'error', time: '22m' },
                    { id: 'TXN-8837', type: 'Gym Sub', user: 'FitZone Addis', amount: '+2,500', status: 'success', time: '34m' },
                ]
            }
        };
    }
};
exports.AdminService = AdminService;
exports.AdminService = AdminService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AdminService);
//# sourceMappingURL=admin.service.js.map