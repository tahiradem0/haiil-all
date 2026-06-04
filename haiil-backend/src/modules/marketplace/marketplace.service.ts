import { Injectable, NotFoundException, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class MarketplaceService {
  constructor(private readonly prisma: PrismaService) {}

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

  async createProduct(data: {
    title: string;
    description?: string;
    price: number;
    stock?: number;
    category?: string;
    imageUrls?: string[];
    isB2BOnly?: boolean;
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
  }) {
    // Calculate total amount and prepare items
    let totalAmount = 0;
    const orderItemsData: any[] = [];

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

      // Decrement stock
      await this.prisma.marketProduct.update({
        where: { id: product.id },
        data: { stock: { decrement: item.quantity } }
      });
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
    // "m" (1) + "-" (1) + uuid (36) + "-" (1) + random (4) = 43 chars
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
    } catch (error) {
      console.error('Failed to initialize Chapa for Marketplace:', error);
      return { order, checkout_url: null, tx_ref: txRef, error: 'Payment gateway unavailable' };
    }
  }

  async verifyChapaPayment(txRef: string) {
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
      // Extract order ID from txRef (format: m-{orderId}-{random})
      const parts = txRef.split('-');
      // UUID has 5 parts. parts[0] is 'm', parts[1] to parts[5] are UUID, parts[6] is random.
      const orderId = parts.slice(1, 6).join('-');

      await this.prisma.marketOrder.update({
        where: { id: orderId },
        data: { status: 'Paid' } // Mark as Paid
      });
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
}

