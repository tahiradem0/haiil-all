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
let MarketplaceService = class MarketplaceService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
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
        let totalAmount = 0;
        const orderItemsData = [];
        for (const item of data.items) {
            const product = await this.getProductById(item.productId);
            if (product.stock < item.quantity) {
                throw new Error(`Not enough stock for product ${product.title}`);
            }
            totalAmount += product.price * item.quantity;
            orderItemsData.push({
                productId: product.id,
                quantity: item.quantity,
                priceAtPurchase: product.price,
            });
            await this.prisma.marketProduct.update({
                where: { id: product.id },
                data: { stock: { decrement: item.quantity } }
            });
        }
        const order = await this.prisma.marketOrder.create({
            data: {
                buyerType: data.buyerType,
                buyerId: data.buyerId,
                totalAmount,
                status: 'Pending',
                shippingAddress: data.shippingAddress,
                contactPhone: data.contactPhone,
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
        const CHAPA_KEY = (process.env.CHAPA_SECRET_KEY || '').replace(/"/g, '');
        const payload = {
            amount: totalAmount.toString(),
            currency: "ETB",
            email: "buyer@haiil.com",
            first_name: "Customer",
            last_name: "Haiil",
            tx_ref: txRef,
            callback_url: "http://localhost:4000/market/checkout/chapa-webhook",
            return_url: `http://localhost:3004/marketplace/verify?tx_ref=${txRef}`,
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
            return { order, checkout_url: null, tx_ref: txRef, error: 'Payment gateway unavailable' };
        }
    }
    async verifyChapaPayment(txRef) {
        const CHAPA_URL = `https://api.chapa.co/v1/transaction/verify/${txRef}`;
        const CHAPA_KEY = (process.env.CHAPA_SECRET_KEY || '').replace(/"/g, '');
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
            await this.prisma.marketOrder.update({
                where: { id: orderId },
                data: { status: 'Paid' }
            });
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
};
exports.MarketplaceService = MarketplaceService;
exports.MarketplaceService = MarketplaceService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], MarketplaceService);
//# sourceMappingURL=marketplace.service.js.map