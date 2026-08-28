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
exports.NutritionOrdersService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma.service");
let NutritionOrdersService = class NutritionOrdersService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async createOrder(data) {
        const { contact, items, totalAmount, deliveryType, deliveryAddress, gymName, paymentMethod, appUserId, contactPhone } = data;
        const orderItems = items.map((item) => ({
            foodName: item.name,
            emoji: item.emoji,
            calories: item.calories,
            protein: item.protein,
            carbs: item.carbs,
            fat: item.fat,
            price: item.price,
            quantity: item.quantity || 1
        }));
        const deliveryFee = deliveryType === 'gym' ? 0 : 50;
        const finalAmount = totalAmount + deliveryFee;
        const order = await this.prisma.nutritionOrder.create({
            data: {
                contact,
                appUserId,
                totalAmount: finalAmount,
                deliveryFee,
                deliveryType,
                deliveryAddress,
                gymName,
                paymentMethod,
                status: paymentMethod === 'cash' ? 'preparing' : 'pending',
                contactPhone,
                items: {
                    create: orderItems
                }
            },
            include: { items: true }
        });
        if (paymentMethod === 'cash') {
            return { order, checkout_url: null, tx_ref: null };
        }
        return await this.initializeChapaPayment(order.id);
    }
    async initializeChapaPayment(orderId, returnUrl) {
        const order = await this.prisma.nutritionOrder.findUnique({
            where: { id: orderId },
            include: { items: true }
        });
        if (!order)
            throw new common_1.NotFoundException('Order not found');
        const txRef = `no-${order.id.split('-')[0]}-${Date.now()}`;
        const CHAPA_URL = "https://api.chapa.co/v1/transaction/initialize";
        const modeSetting = await this.prisma.systemSetting.findUnique({ where: { key: 'CHAPA_MODE' } });
        const isLive = modeSetting?.value === 'live';
        const rawKey = isLive ? process.env.CHAPA_LIVE_SECRET_KEY : process.env.CHAPA_SECRET_KEY;
        const CHAPA_KEY = (rawKey || '').replace(/"/g, '');
        if (!CHAPA_KEY)
            throw new common_1.InternalServerErrorException('Chapa key not configured');
        const appReturnUrl = returnUrl || "haiiluserapp://";
        const payload = {
            amount: order.totalAmount.toString(),
            currency: "ETB",
            email: "order@haiil.com",
            first_name: "Customer",
            last_name: "Haiil",
            tx_ref: txRef,
            callback_url: `${process.env.BACKEND_PUBLIC_URL || 'http://localhost:4000'}/nutrition/orders/chapa-webhook`,
            return_url: `${process.env.BACKEND_PUBLIC_URL || 'http://localhost:4000'}/nutrition/orders/chapa-return?tx_ref=${txRef}&order_id=${order.id}&app_return_url=${encodeURIComponent(appReturnUrl)}`,
            customization: {
                title: "Haiil Nutrition",
                description: `Order ${order.id.slice(0, 8).toUpperCase()}`
            }
        };
        const response = await fetch(CHAPA_URL, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${CHAPA_KEY}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });
        if (!response.ok) {
            const text = await response.text();
            console.error('Chapa init failed for nutrition order', text);
            throw new common_1.InternalServerErrorException('Failed to initialize payment with Chapa');
        }
        const data = await response.json();
        await this.prisma.nutritionOrder.update({
            where: { id: order.id },
            data: { txRef }
        });
        return { order, checkout_url: data.data.checkout_url, tx_ref: txRef };
    }
    async verifyChapaPayment(txRef) {
        const CHAPA_URL = `https://api.chapa.co/v1/transaction/verify/${txRef}`;
        const modeSetting = await this.prisma.systemSetting.findUnique({ where: { key: 'CHAPA_MODE' } });
        const isLive = modeSetting?.value === 'live';
        const rawKey = isLive ? process.env.CHAPA_LIVE_SECRET_KEY : process.env.CHAPA_SECRET_KEY;
        const CHAPA_KEY = (rawKey || '').replace(/"/g, '');
        if (!CHAPA_KEY)
            throw new common_1.InternalServerErrorException('Chapa key not configured');
        const response = await fetch(CHAPA_URL, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${CHAPA_KEY}`
            }
        });
        const data = await response.json();
        if (data.status === 'success' && data.data.status === 'success') {
            const order = await this.prisma.nutritionOrder.findFirst({
                where: { txRef }
            });
            if (!order) {
                console.error('Order not found for txRef', txRef);
                return { status: 'success' };
            }
            if (order.status === 'pending') {
                await this.prisma.nutritionOrder.update({
                    where: { id: order.id },
                    data: { status: 'preparing', paidAt: new Date() }
                });
            }
            return { status: 'success', orderId: order.id };
        }
        else {
            throw new common_1.BadRequestException(`Payment verification failed. Status: ${data?.data?.status || data.status}`);
        }
    }
    async handleChapaReturn(txRef, orderId, appReturnUrl) {
        try {
            await this.verifyChapaPayment(txRef);
        }
        catch (err) {
            console.error('Chapa return verify error for nutrition:', err.message);
        }
        const targetUrl = appReturnUrl || "haiiluserapp://";
        return `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Payment Successful</title>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; text-align: center; background-color: #f8fafc; padding: 40px 20px; margin: 0; }
          .card { background: white; max-width: 400px; margin: 0 auto; padding: 40px 30px; border-radius: 16px; box-shadow: 0 10px 25px rgba(0,0,0,0.05); }
          .icon { font-size: 64px; color: #10b981; margin-bottom: 20px; }
          h1 { color: #0f172a; font-size: 24px; margin-bottom: 10px; }
          p { color: #64748b; font-size: 15px; margin-bottom: 30px; line-height: 1.5; }
          .btn { background: #0f172a; color: white; text-decoration: none; padding: 14px 24px; border-radius: 99px; font-weight: 600; display: inline-block; transition: all 0.2s; }
          .btn:active { transform: scale(0.98); }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="icon">✓</div>
          <h1>Order Received</h1>
          <p>Your nutrition order has been successfully paid. We are preparing it now!</p>
          <button onclick="returnToApp()" class="btn">Return to App</button>
        </div>
        <script>
          function returnToApp() {
            if (window.opener && !window.opener.closed) {
              window.close();
            }
            window.location.href = "${targetUrl}";
          }
          setTimeout(returnToApp, 3000);
        </script>
      </body>
      </html>
    `;
    }
    async getAllOrders() {
        return this.prisma.nutritionOrder.findMany({
            include: { items: true },
            orderBy: { createdAt: 'desc' }
        });
    }
    async getOrdersByContact(contact) {
        return this.prisma.nutritionOrder.findMany({
            where: { contact },
            include: { items: true },
            orderBy: { createdAt: 'desc' }
        });
    }
    async getActiveDelivery(contact) {
        const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000);
        return this.prisma.nutritionOrder.findFirst({
            where: {
                contact,
                OR: [
                    { status: { in: ['preparing', 'delivering'] } },
                    { status: 'delivered', updatedAt: { gte: fiveMinsAgo } }
                ]
            },
            include: { items: true },
            orderBy: { createdAt: 'desc' }
        });
    }
    async updateOrderStatus(id, status) {
        return this.prisma.nutritionOrder.update({
            where: { id },
            data: { status },
            include: { items: true }
        });
    }
};
exports.NutritionOrdersService = NutritionOrdersService;
exports.NutritionOrdersService = NutritionOrdersService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], NutritionOrdersService);
//# sourceMappingURL=nutrition-orders.service.js.map