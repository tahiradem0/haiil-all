import { Injectable, NotFoundException, InternalServerErrorException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import * as crypto from 'crypto';

@Injectable()
export class MarketplaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  // --- Products ---

  async getAllProducts(filters?: { category?: string, isB2BOnly?: boolean }) {
    const where: any = {};
    if (filters?.category) where.category = filters.category;
    if (filters?.isB2BOnly !== undefined) where.isB2BOnly = filters.isB2BOnly;

    return this.prisma.marketProduct.findMany({ where, orderBy: { createdAt: 'desc' } });
  }

  async getProductById(id: string) {
    const product = await this.prisma.marketProduct.findUnique({ where: { id } });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  async getPublicSetting(key: string) {
    const allowed = ['MARKETPLACE_DELIVERY_FEE'];
    if (!allowed.includes(key)) {
      throw new BadRequestException('Unknown setting');
    }
    const setting = await this.prisma.systemSetting.findUnique({ where: { key } });
    return { key, value: setting?.value ?? null };
  }

  async createProduct(data: {
    title: string;
    description?: string;
    price: number;
    stock?: number;
    category?: string;
    imageUrls?: string[];
    isB2BOnly?: boolean;
    rating?: number;
    soldCount?: number;
  }) {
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

  async updateProduct(id: string, data: any) {
    return this.prisma.marketProduct.update({
      where: { id },
      data,
    });
  }

  async deleteProduct(id: string) {
    return this.prisma.marketProduct.delete({ where: { id } });
  }

  // --- Orders ---

  async createOrder(data: {
    buyerType: string;
    buyerId: string;
    items: { productId: string, quantity: number }[];
    shippingAddress?: string;
    contactPhone?: string;
    referralCode?: string;
    returnUrl?: string;
  }) {
    if (!data?.buyerId) {
      throw new BadRequestException('buyerId is required to create an order');
    }
    if (!Array.isArray(data.items) || data.items.length === 0) {
      throw new BadRequestException('At least one order item is required');
    }

    // Calculate total amount and prepare items
    let totalAmount = 0;
    const orderItemsData: any[] = [];

    for (const item of data.items) {
      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty <= 0) {
        throw new BadRequestException('Item quantity must be a positive integer');
      }
      const product = await this.getProductById(item.productId);
      if (product.stock < qty) {
        throw new BadRequestException(`Not enough stock for product ${product.title}`);
      }
      totalAmount += product.price * qty;
      
      orderItemsData.push({
        productId: product.id,
        quantity: qty,
        priceAtPurchase: product.price,
      });

      // Stock is NOT decremented here anymore. It will be decremented upon successful payment.
    }

    // Add delivery fee if applicable
    const modeSettingDelivery = await this.prisma.systemSetting.findUnique({ where: { key: 'MARKETPLACE_DELIVERY_FEE' } });
    const deliveryFee = modeSettingDelivery?.value ? Number(modeSettingDelivery.value) : 500;
    if (totalAmount > 0 && totalAmount <= 50000) {
      totalAmount += deliveryFee;
    }

    // Create Order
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

    // Initialize Chapa Payment (Must be under 50 chars)
    // "m" (1) + "-" (1) + uuid (36) + "-" (1) + hex (6) = 45 chars
    const txRef = `m-${order.id}-${crypto.randomBytes(3).toString('hex')}`;
    const CHAPA_URL = "https://api.chapa.co/v1/transaction/initialize";
    const modeSetting = await this.prisma.systemSetting.findUnique({ where: { key: 'CHAPA_MODE' } });
    const isLive = String(modeSetting?.value || '').replace(/"/g, '').trim().toLowerCase() === 'live';
    const rawKey = isLive ? process.env.CHAPA_LIVE_SECRET_KEY : process.env.CHAPA_SECRET_KEY;
    const CHAPA_KEY = (rawKey || '').replace(/"/g, '').trim();

    let firstName = "Customer";
    let lastName = "Haiil";
    if (data.buyerId && data.buyerId.includes(" ")) {
      const parts = data.buyerId.split(" ");
      firstName = parts[0];
      lastName = parts.slice(1).join(" ");
    } else if (data.buyerId) {
      firstName = data.buyerId;
    }

    const marketplaceBase = (
      process.env.FRONTEND_URL_MARKETPLACE || 'https://haiil.pro.et/marketplace'
    ).replace(/\/+$/, '');
    let safeReturnBase = `${marketplaceBase}/verify`;
    if (data.returnUrl) {
      try {
        const parsed = new URL(data.returnUrl);
        if (['haiil.pro.et', 'www.haiil.pro.et', 'localhost', '127.0.0.1'].includes(parsed.hostname)) {
          safeReturnBase = parsed.toString().split('?')[0];
        }
      } catch {
        // Use canonical fallback
      }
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
      return_url: `${safeReturnBase}?tx_ref=${txRef}`,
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
      return { order, checkout_url: dataJson.data.checkout_url, tx_ref: txRef, mode: isLive ? 'live' : 'test' };
    } catch (error) {
      console.error('Failed to initialize Chapa for Marketplace:', error);
      
      // ROLLBACK: Delete the pending order since payment failed to initialize
      if (order && order.id) {
        try {
          await this.prisma.marketOrder.delete({ where: { id: order.id } });
        } catch (rollbackErr) {
          console.error('Failed to rollback order:', rollbackErr);
        }
      }
      
      return { order: null, checkout_url: null, tx_ref: null, error: 'Payment gateway unavailable. Please check API keys.' };
    }
  }

  async verifyChapaPayment(txRef: string) {
    const CHAPA_URL = `https://api.chapa.co/v1/transaction/verify/${txRef}`;
    const modeSetting = await this.prisma.systemSetting.findUnique({ where: { key: 'CHAPA_MODE' } });
    const isLive = String(modeSetting?.value || '').replace(/"/g, '').trim().toLowerCase() === 'live';
    const rawKey = isLive ? process.env.CHAPA_LIVE_SECRET_KEY : process.env.CHAPA_SECRET_KEY;
    const CHAPA_KEY = (rawKey || '').replace(/"/g, '').trim();
    
    const response = await fetch(CHAPA_URL, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${CHAPA_KEY}`
      }
    });

    const data = await response.json().catch(() => ({}));
    
    if (response.ok && data.status === 'success' && data.data?.status === 'success') {
      // Extract and validate order ID from txRef (format: m-{orderId}-{random})
      if (!/^m-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/i.test(txRef)) {
        return { success: false, message: 'Invalid transaction reference format' };
      }
      const parts = txRef.split('-');
      const orderId = parts.slice(1, 6).join('-');

      const order = await this.prisma.marketOrder.findUnique({
        where: { id: orderId },
        include: { items: true }
      });

      if (!order) {
        return { success: false, message: 'Order not found for this transaction' };
      }

      const paidAmount = Number(data?.data?.amount ?? 0);
      const currency = String(data?.data?.currency || 'ETB').toUpperCase();
      if (currency !== 'ETB' || !Number.isFinite(paidAmount) || paidAmount + 1 < order.totalAmount) {
        return { success: false, message: 'Payment amount or currency does not match order total' };
      }

      // Atomically claim the order and decrement stock in a transaction so
      // duplicate webhooks cannot double-decrement inventory or push stock < 0.
      const alreadyPaid = await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.marketOrder.updateMany({
          where: { id: orderId, status: { not: 'Paid' } },
          data: { status: 'Paid' },
        });
        if (claimed.count === 0) return true;

        for (const item of order.items) {
          await tx.marketProduct.updateMany({
            where: { id: item.productId, stock: { gte: item.quantity } },
            data: { stock: { decrement: item.quantity } },
          });
        }
        return false;
      });

      if (alreadyPaid) {
        return { success: true, orderId, alreadyPaid: true };
      }

      const updatedOrder = await this.prisma.marketOrder.findUnique({
        where: { id: orderId },
      });

      if (updatedOrder) {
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

  async getOrders(filters?: { buyerId?: string }) {
    const where: any = {};
    if (filters?.buyerId) where.buyerId = filters.buyerId;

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

  async updateOrderStatus(id: string, status: string) {
    return this.prisma.marketOrder.update({
      where: { id },
      data: { status }
    });
  }

  // --- Analytics ---

  async getAnalytics() {
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    
    // 1. GMV Trend (last 7 days)
    const gmvTrend: { day: string; gmv: number }[] = [];
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(today.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const recentOrders = await this.prisma.marketOrder.findMany({
      where: {
        createdAt: { gte: sevenDaysAgo },
        status: { not: 'Pending' } // only count paid/delivered towards GMV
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

    // 2. Total Monthly GMV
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
    } else if (totalMonthlyGMV > 0) {
      growth = 100; // infinite growth from 0
    }

    // 3. Category Pie
    const allProducts = await this.prisma.marketProduct.findMany();
    const categoryMap = new Map<string, number>();
    for (const p of allProducts) {
      const cat = p.category || 'General';
      categoryMap.set(cat, (categoryMap.get(cat) || 0) + 1);
    }
    
    const colors = ['#7C3AED', '#10B981', '#0EA5E9', '#F59E0B', '#EC4899', '#6366F1'];
    const totalProducts = allProducts.length || 1; // avoid div by 0
    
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
}

