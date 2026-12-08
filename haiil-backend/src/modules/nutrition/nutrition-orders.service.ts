import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma.service';
import { sanitizeAppReturnUrl } from '../../common/utils/return-url.util';

function canonicalContact(raw: unknown): string {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  if (clean.includes('@')) return clean.toLowerCase();
  const compact = clean.replace(/[\s\-()]/g, '');
  if (/^0[79]\d{8}$/.test(compact)) return `+251${compact.slice(1)}`;
  if (/^251[79]\d{8}$/.test(compact)) return `+${compact}`;
  return compact;
}

function contactVariants(raw: string): string[] {
  const clean = String(raw || '').trim();
  if (!clean) return [];
  const canon = canonicalContact(clean);
  const out = new Set([clean, canon]);
  if (canon.startsWith('+251') && canon.length === 13) {
    out.add(`0${canon.slice(4)}`);
    out.add(canon.slice(1));
  }
  return Array.from(out).filter(Boolean);
}

@Injectable()
export class NutritionOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async getRatePerMeter(): Promise<number> {
    const rateSetting = await this.prisma.systemSetting
      .findUnique({ where: { key: 'FOOD_DELIVERY_RATE_PER_METER' } })
      .catch(() => null);
    const parsed = Number(rateSetting?.value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0.05;
  }

  async getDeliveryAvailability() {
    const [setting, ratePerMeter] = await Promise.all([
      this.prisma.systemSetting
        .findUnique({ where: { key: 'FOOD_DELIVERY_ENABLED' } })
        .catch(() => null),
      this.getRatePerMeter(),
    ]);
    return { enabled: setting?.value === 'true', ratePerMeter };
  }

  async createOrder(data: any) {
    const availability = await this.getDeliveryAvailability();
    if (!availability.enabled) {
      throw new ForbiddenException(
        'Food delivery service is currently turned off. Please prepare this meal using the recipe guide.',
      );
    }

    const { contact, items, totalAmount, deliveryType, deliveryAddress, gymName, paymentMethod, appUserId, contactPhone } = data;
    const safeItems = Array.isArray(items) ? items : [];
    const orderItems = safeItems.map((item: any) => ({
      foodName: item.name,
      emoji: item.emoji,
      calories: Number(item.calories || 0),
      protein: item.protein !== undefined ? Number(item.protein) : undefined,
      carbs: item.carbs !== undefined ? Number(item.carbs) : undefined,
      fat: item.fat !== undefined ? Number(item.fat) : undefined,
      price: Number(item.price || 0),
      quantity: Number(item.quantity || 1),
    }));

    const itemsSubtotal = orderItems.reduce(
      (sum: number, item: any) => sum + Number(item.price || 0) * Number(item.quantity || 1),
      0,
    );
    const baseAmount = itemsSubtotal > 0 ? itemsSubtotal : Math.max(0, Number(totalAmount || 0));

    let distanceMeters = 0;
    let deliveryFee = 0;
    if (deliveryType !== 'gym') {
      const parsedDist = Number(data.distanceMeters);
      distanceMeters =
        Number.isFinite(parsedDist) && parsedDist > 0
          ? Math.min(Math.round(parsedDist), 100000)
          : 1000;
      deliveryFee = Math.round(distanceMeters * availability.ratePerMeter * 100) / 100;
    }

    const finalAmount = Math.round((baseAmount + deliveryFee) * 100) / 100;

    const order = await this.prisma.nutritionOrder.create({
      data: {
        contact,
        appUserId,
        totalAmount: finalAmount,
        deliveryFee,
        distanceMeters,
        deliveryType: deliveryType || 'gym',
        deliveryAddress,
        gymName,
        paymentMethod,
        status: paymentMethod === 'cash' ? 'preparing' : 'pending',
        contactPhone,
        messages: [],
        items: {
          create: orderItems
        }
      },
      include: { items: true }
    });

    if (paymentMethod === 'cash') {
      return { order, checkout_url: null, tx_ref: null };
    }

    return await this.initializeChapaPayment(order.id, data.returnUrl);
  }

  private async getChapaSecretConfig(): Promise<{ isLive: boolean; key: string }> {
    const modeSetting = await this.prisma.systemSetting.findUnique({ where: { key: 'CHAPA_MODE' } });
    const isLive = String(modeSetting?.value || '').replace(/"/g, '').trim().toLowerCase() === 'live';
    const rawKey = isLive ? process.env.CHAPA_LIVE_SECRET_KEY : process.env.CHAPA_SECRET_KEY;
    const key = (rawKey || '').replace(/"/g, '').trim();
    if (!key) {
      throw new InternalServerErrorException(
        isLive ? 'Chapa live key is not configured on the server' : 'Chapa test key is not configured on the server',
      );
    }
    return { isLive, key };
  }

  async initializeChapaPayment(orderId: string, returnUrl?: string, user?: any) {
    const order = user
      ? await this.assertOrderAccess(orderId, user)
      : await this.prisma.nutritionOrder.findUnique({
          where: { id: orderId },
          include: { items: true }
        });

    if (!order) throw new NotFoundException('Order not found');
    if (!Number.isFinite(Number(order.totalAmount)) || Number(order.totalAmount) <= 0) {
      throw new BadRequestException('Order total must be greater than zero');
    }

    // tx_ref limit is 50 chars in Chapa
    const txRef = `no-${order.id.split('-')[0]}-${Date.now()}`;
    const CHAPA_URL = "https://api.chapa.co/v1/transaction/initialize";
    const { isLive, key: CHAPA_KEY } = await this.getChapaSecretConfig();

    const appReturnUrl = sanitizeAppReturnUrl(returnUrl);
    const customerEmail = order.contact && order.contact.includes('@')
      ? order.contact.trim()
      : 'orders@haiil.pro.et';

    const payload: any = {
      amount: (Math.round(Number(order.totalAmount) * 100) / 100).toString(),
      currency: "ETB",
      email: customerEmail,
      first_name: "Haiil",
      last_name: "Member",
      tx_ref: txRef,
      callback_url: `${process.env.BACKEND_PUBLIC_URL || 'http://localhost:4000'}/nutrition/orders/chapa-webhook`,
      return_url: `${process.env.BACKEND_PUBLIC_URL || 'http://localhost:4000'}/nutrition/orders/chapa-return?tx_ref=${txRef}&order_id=${order.id}&app_return_url=${encodeURIComponent(appReturnUrl)}`,
      customization: {
        title: "Haiil Nutrition",
        description: `Order ${order.id.slice(0, 8).toUpperCase()}`
      }
    };
    if (order.contactPhone || (order.contact && !order.contact.includes('@'))) {
      payload.phone_number = order.contactPhone || order.contact;
    }

    const response = await fetch(CHAPA_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${CHAPA_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data: any = await response.json().catch(() => ({}));
    if (!response.ok || !data?.data?.checkout_url) {
      console.error('Chapa init failed for nutrition order', data);
      throw new InternalServerErrorException(data?.message || 'Failed to initialize payment with Chapa');
    }

    await this.prisma.nutritionOrder.update({
      where: { id: order.id },
      data: { txRef }
    });

    return { order, checkout_url: data.data.checkout_url, tx_ref: txRef, mode: isLive ? 'live' : 'test' };
  }

  async verifyChapaPayment(txRef: string) {
    const CHAPA_URL = `https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(txRef)}`;
    const { key: CHAPA_KEY } = await this.getChapaSecretConfig();

    const response = await fetch(CHAPA_URL, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${CHAPA_KEY}`
      }
    });

    const data: any = await response.json().catch(() => ({}));

    if (response.ok && data.status === 'success' && data.data?.status === 'success') {
      const order = await this.prisma.nutritionOrder.findFirst({
        where: { txRef }
      });

      if (!order) {
        console.error('Order not found for txRef', txRef);
        return { status: 'success' };
      }

      const paidAmount = Number(data?.data?.amount ?? 0);
      const currency = String(data?.data?.currency || 'ETB').toUpperCase();
      if (currency !== 'ETB' || !Number.isFinite(paidAmount) || paidAmount + 1 < Number(order.totalAmount)) {
        return { status: 'failed', message: 'Paid amount does not match order total' };
      }

      await this.prisma.nutritionOrder.updateMany({
        where: { id: order.id, status: 'pending' },
        data: { status: 'preparing', paidAt: new Date() }
      });

      return { status: 'success', orderId: order.id };
    } else {
      return { status: 'pending', chapaStatus: data?.data?.status || data?.status || 'pending' };
    }
  }

  async handleChapaReturn(txRef: string, orderId: string, appReturnUrl?: string) {
    try {
      await this.verifyChapaPayment(txRef);
    } catch (err) {
      console.error('Chapa return verify error for nutrition:', err.message);
    }

    const targetUrl = sanitizeAppReturnUrl(appReturnUrl);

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
            window.location.href = ${JSON.stringify(targetUrl)};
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

  async getOrdersForGym(gymId: string) {
    const gym = await this.prisma.gymAdmin.findUnique({ where: { id: gymId } });
    if (!gym) return [];
    const members = await this.prisma.gymMember.findMany({
      where: { gymId },
      select: { phone: true, email: true, appUserId: true },
    });
    const contacts = Array.from(
      new Set(
        members
          .flatMap((m) => [m.phone, m.email])
          .filter((v): v is string => Boolean(v)),
      ),
    );
    const appUserIds = Array.from(
      new Set(members.map((m) => m.appUserId).filter((v): v is string => Boolean(v))),
    );

    const orFilters: any[] = [{ gymName: { equals: gym.gymName, mode: 'insensitive' } }];
    if (contacts.length > 0) orFilters.push({ contact: { in: contacts } });
    if (appUserIds.length > 0) orFilters.push({ appUserId: { in: appUserIds } });

    return this.prisma.nutritionOrder.findMany({
      where: { OR: orFilters },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateGymOrderStatus(orderId: string, status: string, user: any) {
    const existing = await this.prisma.nutritionOrder.findUnique({ where: { id: orderId } });
    if (!existing) throw new NotFoundException('Order not found');

    if (user?.role === 'gym_admin' && user?.gymId) {
      const gymOrders = await this.getOrdersForGym(user.gymId);
      if (!gymOrders.some((o) => o.id === orderId)) {
        throw new ForbiddenException('Order does not belong to your gym.');
      }
    }

    return this.prisma.nutritionOrder.update({
      where: { id: orderId },
      data: { status },
      include: { items: true },
    });
  }

  async getOrdersByContact(contact: string) {
    const variants = contactVariants(contact);
    const where: any = contact.includes('@')
      ? { contact: { equals: contact.trim(), mode: 'insensitive' } }
      : { OR: [{ contact: { in: variants } }, { contactPhone: { in: variants } }] };
    return this.prisma.nutritionOrder.findMany({
      where,
      include: { items: true },
      orderBy: { createdAt: 'desc' }
    });
  }

  async getActiveDelivery(contact: string) {
    const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000);
    const variants = contactVariants(contact);
    const contactFilter: any = contact.includes('@')
      ? { contact: { equals: contact.trim(), mode: 'insensitive' } }
      : { OR: [{ contact: { in: variants } }, { contactPhone: { in: variants } }] };
    return this.prisma.nutritionOrder.findFirst({
      where: {
        AND: [
          contactFilter,
          {
            OR: [
              { status: { in: ['paid', 'preparing', 'delivering'] } },
              { status: 'delivered', updatedAt: { gte: fiveMinsAgo } }
            ]
          }
        ]
      },
      include: { items: true },
      orderBy: { createdAt: 'desc' }
    });
  }

  async updateOrderStatus(id: string, status: string) {
    return this.prisma.nutritionOrder.update({
      where: { id },
      data: { status },
      include: { items: true }
    });
  }

  private async assertOrderAccess(orderId: string, user: any) {
    const order = await this.prisma.nutritionOrder.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (user?.role === 'superadmin') return order;
    if (user?.role === 'gym_admin' && user?.gymId) {
      const gymOrders = await this.getOrdersForGym(user.gymId);
      if (!gymOrders.some((o) => o.id === orderId)) {
        throw new ForbiddenException('Order does not belong to your gym.');
      }
      return order;
    }
    if (
      user?.role === 'member' &&
      (!user.contact || canonicalContact(order.contact) !== canonicalContact(user.contact))
    ) {
      throw new ForbiddenException('You can only access your own order.');
    }
    return order;
  }

  async getOrderById(id: string, user: any) {
    return this.assertOrderAccess(id, user);
  }

  async assignCourier(
    id: string,
    body: { courierName?: string; courierPhone?: string; courierNote?: string; status?: string },
    user: any,
  ) {
    await this.assertOrderAccess(id, user);
    const updateData: any = {};
    if (body.courierName !== undefined) updateData.courierName = String(body.courierName || '').trim() || null;
    if (body.courierPhone !== undefined) updateData.courierPhone = String(body.courierPhone || '').trim() || null;
    if (body.courierNote !== undefined) updateData.courierNote = String(body.courierNote || '').trim() || null;
    if (body.status && ['pending', 'paid', 'preparing', 'delivering', 'delivered', 'cancelled'].includes(body.status)) {
      updateData.status = body.status;
    }
    return this.prisma.nutritionOrder.update({
      where: { id },
      data: updateData,
      include: { items: true },
    });
  }

  async addMessage(
    id: string,
    body: { text: string; senderName?: string },
    user: any,
  ) {
    const text = String(body?.text || '').trim();
    if (!text) {
      throw new BadRequestException('Message text cannot be empty.');
    }
    if (text.length > 500) {
      throw new BadRequestException('Message must be 500 characters or fewer.');
    }
    const order = await this.assertOrderAccess(id, user);
    const existing: any[] = Array.isArray(order.messages) ? [...(order.messages as any[])] : [];
    const sender = user?.role === 'member' ? 'member' : 'courier';
    const senderName =
      sender === 'member'
        ? (String(body?.senderName || '').trim() || 'Customer')
        : (String(body?.senderName || '').trim() || order.courierName || 'Delivery Courier');
    existing.push({
      id: crypto.randomUUID(),
      sender,
      senderName,
      text,
      createdAt: new Date().toISOString(),
    });
    return this.prisma.nutritionOrder.update({
      where: { id },
      data: { messages: existing },
      include: { items: true },
    });
  }
}
