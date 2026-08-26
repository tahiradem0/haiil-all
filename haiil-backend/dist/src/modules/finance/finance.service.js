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
exports.FinanceService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma.service");
let FinanceService = class FinanceService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getDashboard() {
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const currentDate = new Date();
        const currentMonthIndex = currentDate.getMonth();
        const last5Months = [];
        for (let i = 4; i >= 0; i--) {
            let d = new Date(currentDate.getFullYear(), currentDate.getMonth() - i, 1);
            last5Months.push({
                label: months[d.getMonth()],
                month: d.getMonth(),
                year: d.getFullYear(),
                gymSubs: 0,
                marketplace: 0,
                foodDelivery: 0,
                hardware: 0,
                totalIncome: 0,
                totalOutcome: 0,
            });
        }
        const startDate = new Date(currentDate.getFullYear(), currentDate.getMonth() - 4, 1);
        const [bills, marketOrders, nutritionOrders, expenses] = await Promise.all([
            this.prisma.memberBill.findMany({ where: { status: 'paid', createdAt: { gte: startDate } } }),
            this.prisma.marketOrder.findMany({ where: { status: { in: ['Paid', 'Shipped', 'Delivered'] }, createdAt: { gte: startDate } } }),
            this.prisma.nutritionOrder.findMany({ where: { status: { not: 'pending' }, createdAt: { gte: startDate } } }),
            this.prisma.systemExpense.findMany({ where: { createdAt: { gte: startDate } } }),
        ]);
        for (const b of bills) {
            const monthIdx = last5Months.findIndex(m => m.month === b.createdAt.getMonth() && m.year === b.createdAt.getFullYear());
            if (monthIdx !== -1) {
                last5Months[monthIdx].gymSubs += b.amount;
                last5Months[monthIdx].totalIncome += b.amount;
            }
        }
        for (const mo of marketOrders) {
            const monthIdx = last5Months.findIndex(m => m.month === mo.createdAt.getMonth() && m.year === mo.createdAt.getFullYear());
            if (monthIdx !== -1) {
                last5Months[monthIdx].marketplace += mo.totalAmount;
                last5Months[monthIdx].totalIncome += mo.totalAmount;
            }
        }
        for (const no of nutritionOrders) {
            const monthIdx = last5Months.findIndex(m => m.month === no.createdAt.getMonth() && m.year === no.createdAt.getFullYear());
            if (monthIdx !== -1) {
                last5Months[monthIdx].foodDelivery += no.totalAmount;
                last5Months[monthIdx].totalIncome += no.totalAmount;
            }
        }
        for (const ex of expenses) {
            const monthIdx = last5Months.findIndex(m => m.month === ex.createdAt.getMonth() && m.year === ex.createdAt.getFullYear());
            if (monthIdx !== -1) {
                last5Months[monthIdx].totalOutcome += ex.amount;
            }
        }
        const incomeData = last5Months.map(m => ({
            m: m.label,
            gymSubs: m.gymSubs,
            marketplace: m.marketplace,
            foodDelivery: m.foodDelivery,
            hardware: 0,
        }));
        const monthlyPL = last5Months.map(m => ({
            m: m.label,
            income: m.totalIncome,
            outcome: m.totalOutcome
        }));
        const allOutcomes = await this.prisma.systemExpense.findMany({ orderBy: { createdAt: 'desc' } });
        return {
            incomeData,
            monthlyPL,
            outcomes: allOutcomes,
            currentMonthLabel: months[currentMonthIndex]
        };
    }
    async getInvoices() {
        const [bills, marketOrders, nutritionOrders] = await Promise.all([
            this.prisma.memberBill.findMany({ include: { member: true }, orderBy: { createdAt: 'desc' }, take: 50 }),
            this.prisma.marketOrder.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
            this.prisma.nutritionOrder.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
        ]);
        const invoices = [];
        for (const b of bills) {
            invoices.push({
                id: 'INV-' + b.id.slice(0, 4).toUpperCase(),
                originalId: b.id,
                date: b.createdAt,
                user: b.member?.name || 'Unknown Member',
                recipient: b.gymName || 'Gym',
                amount: b.amount,
                status: b.status === 'paid' ? 'Paid' : (b.status === 'disputed' ? 'Disputed' : 'Pending'),
                type: 'Gym Sub'
            });
        }
        for (const m of marketOrders) {
            invoices.push({
                id: 'INV-' + m.id.slice(0, 4).toUpperCase(),
                originalId: m.id,
                date: m.createdAt,
                user: 'User ' + m.buyerId.slice(0, 4),
                recipient: 'Haiil Market',
                amount: m.totalAmount,
                status: m.status === 'Paid' ? 'Paid' : (m.status === 'Pending' ? 'Pending' : 'Delivered'),
                type: 'Marketplace'
            });
        }
        for (const n of nutritionOrders) {
            invoices.push({
                id: 'INV-' + n.id.slice(0, 4).toUpperCase(),
                originalId: n.id,
                date: n.createdAt,
                user: n.contact || 'User',
                recipient: 'Haiil Food Hub',
                amount: n.totalAmount,
                status: n.status === 'paid' || n.status === 'delivered' || n.status === 'delivering' ? 'Paid' : 'Pending',
                type: 'Food Delivery'
            });
        }
        invoices.sort((a, b) => b.date.getTime() - a.date.getTime());
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);
        const processedToday = invoices.filter(i => i.date >= startOfToday).reduce((sum, i) => sum + i.amount, 0);
        const pendingRefunds = invoices.filter(i => i.status === 'Refund Pending').length;
        const activeDisputes = invoices.filter(i => i.status === 'Disputed').length;
        return {
            invoices: invoices.slice(0, 100),
            metrics: {
                processedToday,
                pendingRefunds,
                activeDisputes,
                generated: invoices.length
            }
        };
    }
    async addExpense(data) {
        return this.prisma.systemExpense.create({ data });
    }
    async deleteExpense(id) {
        return this.prisma.systemExpense.delete({ where: { id } });
    }
};
exports.FinanceService = FinanceService;
exports.FinanceService = FinanceService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], FinanceService);
//# sourceMappingURL=finance.service.js.map