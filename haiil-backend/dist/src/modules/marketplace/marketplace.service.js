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
exports.MarketplaceService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma.service");
const event_emitter_1 = require("@nestjs/event-emitter");
let MarketplaceService = class MarketplaceService {
    prisma;
    eventEmitter;
    constructor(prisma, eventEmitter) {
        this.prisma = prisma;
        this.eventEmitter = eventEmitter;
    }
    async getAllProducts(filters) {
        const where = {};
        if (filters?.category)
            where.category = filters.category;
        if (filters?.isB2BOnly !== undefined)
            where.isB2BOnly = filters.isB2BOnly;
        return this.prisma.marketProduct.findMany({ where, orderBy: { createdAt: 'desc' } });
    }
    async getProductById(id) {
        const product = await this.prisma.marketProduct.findUnique({ where: { id } });
        if (!product)
            throw new common_1.NotFoundException('Product not found');
        return product;
    }
    async createProduct(data) {
        return this.prisma.marketProduct.create({
            data: {
                title: data.title,
                description: data.description,
                price: data.price,
                stock: data.stock || 0,
                category: data.category || 'General',
                imageUrls: data.imageUrls || [],
                isB2BOnly: data.isB2BOnly || false,
                rating: data.rating || 4.8,
                soldCount: data.soldCount || 120,
            }
        });
    }
    async updateProduct(id, data) {
        return this.prisma.marketProduct.update({
            where: { id },
            data,
        });
    }
    async deleteProduct(id) {
        return this.prisma.marketProduct.delete({ where: { id } });
    }
    async createOrder(data) {
        if (!data.buyerId) {
            throw new Error("buyerId is required to create an order");
        }
        let totalAmount = 0;
        const orderItemsData = [];
        for (const item of data.items) {
            const product = await this.getProductById(item.productId);
            if (product.stock < item.quantity) {
                throw new common_1.BadRequestException(`Not enough stock for product ${product.title}`);
            }
            totalAmount += product.price * item.quantity;
            orderItemsData.push({
                productId: product.id,
                quantity: item.quantity,
                priceAtPurchase: product.price,
            });
        }
        const modeSettingDelivery = await this.prisma.systemSetting.findUnique({ where: { key: 'MARKETPLACE_DELIVERY_FEE' } });
        const deliveryFee = modeSettingDelivery?.value ? Number(modeSettingDelivery.value) : 500;
        if (totalAmount > 0 && totalAmount <= 50000) {
            totalAmount += deliveryFee;
        }
        const order = await this.prisma.marketOrder.create({
            data: {
                buyerType: data.buyerType,
                buyerId: data.buyerId,
                totalAmount,
                status: 'Pending',
                shippingAddress: data.shippingAddress,
                contactPhone: data.contactPhone,
                referralCode: data.referralCode,
                items: {
                    create: orderItemsData,
                }
            },
            include: {
                items: {
                    include: {
                        product: true
                    }
                }
            }
        });
        const txRef = `m-${order.id}-${Math.floor(Math.random() * 10000)}`;
        const CHAPA_URL = "https://api.chapa.co/v1/transaction/initialize";
        const modeSetting = await this.prisma.systemSetting.findUnique({ where: { key: 'CHAPA_MODE' } });
        const isLive = modeSetting?.value === 'live';
        const rawKey = isLive ? process.env.CHAPA_LIVE_SECRET_KEY : process.env.CHAPA_SECRET_KEY;
        const CHAPA_KEY = (rawKey || '').replace(/"/g, '');
        let firstName = "Customer";
        let lastName = "Haiil";
        if (data.buyerId && data.buyerId.includes(" ")) {
            const parts = data.buyerId.split(" ");
            firstName = parts[0];
            lastName = parts.slice(1).join(" ");
        }
        else if (data.buyerId) {
            firstName = data.buyerId;
        }
        const payload = {
            amount: totalAmount.toString(),
            currency: "ETB",
            email: "buyer@haiil.com",
            first_name: firstName,
            last_name: lastName,
            phone_number: data.contactPhone,
            tx_ref: txRef,
            callback_url: `${process.env.BACKEND_PUBLIC_URL || 'http://localhost:4000'}/market/checkout/chapa-webhook`,
            return_url: `${(process.env.FRONTEND_URL_MARKETPLACE || '').includes('vercel.app') ? 'https://haiil.pro.et' : (process.env.FRONTEND_URL_MARKETPLACE || 'http://localhost:3004')}/marketplace/verify?tx_ref=${txRef}`,
            customization: {
                title: "Haiil Market",
                description: `Payment for Order ${order.id.slice(0, 8).toUpperCase()}`
            }
        };
        try {
            const response = await fetch(CHAPA_URL, {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${CHAPA_KEY}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });
            if (!response.ok) {
                const errText = await response.text();
                console.error('Chapa API failed response:', errText);
                throw new Error('Chapa API failed: ' + errText);
            }
            const dataJson = await response.json();
            return { order, checkout_url: dataJson.data.checkout_url, tx_ref: txRef };
        }
        catch (error) {
            console.error('Failed to initialize Chapa for Marketplace:', error);
            if (order && order.id) {
                try {
                    await this.prisma.marketOrder.delete({ where: { id: order.id } });
                }
                catch (rollbackErr) {
                    console.error('Failed to rollback order:', rollbackErr);
                }
            }
            return { order: null, checkout_url: null, tx_ref: null, error: 'Payment gateway unavailable. Please check API keys.' };
        }
    }
    async verifyChapaPayment(txRef) {
        const CHAPA_URL = `https://api.chapa.co/v1/transaction/verify/${txRef}`;
        const modeSetting = await this.prisma.systemSetting.findUnique({ where: { key: 'CHAPA_MODE' } });
        const isLive = modeSetting?.value === 'live';
        const rawKey = isLive ? process.env.CHAPA_LIVE_SECRET_KEY : process.env.CHAPA_SECRET_KEY;
        const CHAPA_KEY = (rawKey || '').replace(/"/g, '');
        const response = await fetch(CHAPA_URL, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${CHAPA_KEY}`
            }
        });
        const data = await response.json();
        if (data.status === 'success') {
            const parts = txRef.split('-');
            const orderId = parts.slice(1, 6).join('-');
            const order = await this.prisma.marketOrder.findUnique({
                where: { id: orderId },
                include: { items: true }
            });
            if (order && order.status !== 'Paid') {
                for (const item of order.items) {
                    await this.prisma.marketProduct.update({
                        where: { id: item.productId },
                        data: { stock: { decrement: item.quantity } }
                    });
                }
                const updatedOrder = await this.prisma.marketOrder.update({
                    where: { id: orderId },
                    data: { status: 'Paid' }
                });
                this.eventEmitter.emit('order.completed', {
                    orderId: updatedOrder.id,
                    referralCode: updatedOrder.referralCode,
                    amount: updatedOrder.totalAmount
                });
            }
            return { success: true, orderId };
        }
        return { success: false, message: 'Payment verification failed' };
    }
    async getOrders(filters) {
        const where = {};
        if (filters?.buyerId)
            where.buyerId = filters.buyerId;
        return this.prisma.marketOrder.findMany({
            where,
            include: {
                items: {
                    include: { product: true }
                }
            },
            orderBy: { createdAt: 'desc' }
        });
    }
    async updateOrderStatus(id, status) {
        return this.prisma.marketOrder.update({
            where: { id },
            data: { status }
        });
    }
    async getAnalytics() {
        const today = new Date();
        today.setHours(23, 59, 59, 999);
        const gmvTrend = [];
        const sevenDaysAgo = new Date(today);
        sevenDaysAgo.setDate(today.getDate() - 6);
        sevenDaysAgo.setHours(0, 0, 0, 0);
        const recentOrders = await this.prisma.marketOrder.findMany({
            where: {
                createdAt: { gte: sevenDaysAgo },
                status: { not: 'Pending' }
            }
        });
        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        for (let i = 6; i >= 0; i--) {
            const targetDate = new Date(today);
            targetDate.setDate(today.getDate() - i);
            const dayName = days[targetDate.getDay()];
            const dayTotal = recentOrders
                .filter(o => new Date(o.createdAt).toDateString() === targetDate.toDateString())
                .reduce((sum, o) => sum + o.totalAmount, 0);
            gmvTrend.push({ day: dayName, gmv: dayTotal });
        }
        const firstDayThisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        const thisMonthOrders = await this.prisma.marketOrder.findMany({
            where: {
                createdAt: { gte: firstDayThisMonth },
                status: { not: 'Pending' }
            }
        });
        const totalMonthlyGMV = thisMonthOrders.reduce((sum, o) => sum + o.totalAmount, 0);
        const firstDayLastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
        const lastMonthOrders = await this.prisma.marketOrder.findMany({
            where: {
                createdAt: { gte: firstDayLastMonth, lt: firstDayThisMonth },
                status: { not: 'Pending' }
            }
        });
        const totalLastMonthGMV = lastMonthOrders.reduce((sum, o) => sum + o.totalAmount, 0);
        let growth = 0;
        if (totalLastMonthGMV > 0) {
            growth = Math.round(((totalMonthlyGMV - totalLastMonthGMV) / totalLastMonthGMV) * 100);
        }
        else if (totalMonthlyGMV > 0) {
            growth = 100;
        }
        const allProducts = await this.prisma.marketProduct.findMany();
        const categoryMap = new Map();
        for (const p of allProducts) {
            const cat = p.category || 'General';
            categoryMap.set(cat, (categoryMap.get(cat) || 0) + 1);
        }
        const colors = ['#7C3AED', '#10B981', '#0EA5E9', '#F59E0B', '#EC4899', '#6366F1'];
        const totalProducts = allProducts.length || 1;
        let colorIdx = 0;
        const categoryPie = Array.from(categoryMap.entries()).map(([name, count]) => {
            const val = Math.round((count / totalProducts) * 100);
            const color = colors[colorIdx % colors.length];
            colorIdx++;
            return { name, value: val, color };
        });
        return {
            gmvTrend,
            categoryPie,
            kpis: {
                totalMonthlyGMV,
                growth,
                platformCommission: Math.round(totalMonthlyGMV * 0.15)
            }
        };
    }
};
exports.MarketplaceService = MarketplaceService;
exports.MarketplaceService = MarketplaceService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        event_emitter_1.EventEmitter2])
], MarketplaceService);
//# sourceMappingURL=marketplace.service.js.map