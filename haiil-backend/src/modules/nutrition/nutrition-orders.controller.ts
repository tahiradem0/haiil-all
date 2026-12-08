import { Controller, Get, Post, Put, Body, Param, Query, Header, Req, ForbiddenException } from '@nestjs/common';
import { NutritionOrdersService } from './nutrition-orders.service';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

const MEMBER_ROLES = ['member', 'gym_admin', 'superadmin'] as const;

function canonicalContact(raw: unknown): string {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  if (clean.includes('@')) return clean.toLowerCase();
  const compact = clean.replace(/[\s\-()]/g, '');
  if (/^0[79]\d{8}$/.test(compact)) return `+251${compact.slice(1)}`;
  if (/^251[79]\d{8}$/.test(compact)) return `+${compact}`;
  return compact;
}

@Controller('nutrition/orders')
export class NutritionOrdersController {
  constructor(private readonly ordersService: NutritionOrdersService) {}

  @Public()
  @Get('availability')
  async getDeliveryAvailability() {
    return this.ordersService.getDeliveryAvailability();
  }

  @Roles(...MEMBER_ROLES)
  @Post()
  async createOrder(@Body() data: any, @Req() req: any) {
    if (
      req.user?.role === 'member' &&
      data?.contact &&
      req.user?.contact &&
      canonicalContact(data.contact) !== canonicalContact(req.user.contact)
    ) {
      throw new ForbiddenException('You can only create orders for your own account.');
    }
    const payload = {
      ...data,
      contact: data?.contact || req.user?.contact,
      appUserId: data?.appUserId || (req.user?.role === 'member' ? req.user?.sub : undefined),
    };
    return this.ordersService.createOrder(payload);
  }

  @Roles(...MEMBER_ROLES)
  @Post(':id/pay-chapa')
  async initializeChapaPayment(
    @Param('id') id: string,
    @Body('returnUrl') returnUrl: string | undefined,
    @Req() req: any,
  ) {
    return this.ordersService.initializeChapaPayment(id, returnUrl, req.user);
  }

  @Public()
  @Post('chapa-webhook')
  async chapaWebhook(@Body() data: any) {
    // Chapa sends webhook on success
    if (data && data.tx_ref) {
      await this.ordersService.verifyChapaPayment(data.tx_ref);
    }
    return { status: 'ok' };
  }

  @Public()
  @Get('chapa-return')
  @Header('Content-Type', 'text/html')
  async handleChapaReturn(
    @Query('tx_ref') txRef: string,
    @Query('order_id') orderId: string,
    @Query('amp;order_id') ampOrderId: string,
    @Query('app_return_url') appReturnUrl: string,
  ) {
    return this.ordersService.handleChapaReturn(txRef, orderId || ampOrderId, appReturnUrl);
  }

  @Public()
  @Get('chapa-verify/:txRef')
  async verifyChapaPayment(@Param('txRef') txRef: string) {
    return this.ordersService.verifyChapaPayment(txRef);
  }

  @Roles(...MEMBER_ROLES)
  @Get('mine/:contact')
  async getMyOrders(@Param('contact') contact: string, @Req() req: any) {
    this.assertContact(req, contact);
    return this.ordersService.getOrdersByContact(contact);
  }

  @Roles(...MEMBER_ROLES)
  @Get('active/:contact')
  async getActiveDelivery(@Param('contact') contact: string, @Req() req: any) {
    this.assertContact(req, contact);
    return this.ordersService.getActiveDelivery(contact);
  }

  @Roles('superadmin', 'gym_admin')
  @Get('gym/:gymId')
  async getGymOrders(@Param('gymId') gymId: string, @Req() req: any) {
    if (req.user?.role === 'gym_admin' && req.user?.gymId && req.user.gymId !== gymId) {
      throw new ForbiddenException('You can only view orders for your own gym.');
    }
    return this.ordersService.getOrdersForGym(gymId);
  }

  @Roles('superadmin', 'gym_admin')
  @Put('gym/:id/status')
  async updateGymOrderStatus(
    @Param('id') id: string,
    @Body('status') status: string,
    @Req() req: any,
  ) {
    return this.ordersService.updateGymOrderStatus(id, status, req.user);
  }

  @Roles('superadmin')
  @Get()
  async getAllOrders() {
    return this.ordersService.getAllOrders();
  }

  @Roles('superadmin')
  @Put(':id/status')
  async updateOrderStatus(
    @Param('id') id: string,
    @Body('status') status: string
  ) {
    return this.ordersService.updateOrderStatus(id, status);
  }

  @Roles('superadmin', 'gym_admin')
  @Put(':id/courier')
  async assignCourier(
    @Param('id') id: string,
    @Body() body: { courierName?: string; courierPhone?: string; courierNote?: string; status?: string },
    @Req() req: any,
  ) {
    return this.ordersService.assignCourier(id, body, req.user);
  }

  @Roles(...MEMBER_ROLES)
  @Post(':id/messages')
  async addMessage(
    @Param('id') id: string,
    @Body() body: { text: string; senderName?: string },
    @Req() req: any,
  ) {
    return this.ordersService.addMessage(id, body, req.user);
  }

  @Roles(...MEMBER_ROLES)
  @Get(':id')
  async getOrderById(@Param('id') id: string, @Req() req: any) {
    return this.ordersService.getOrderById(id, req.user);
  }

  private assertContact(req: any, contact: string) {
    if (req.user?.role === 'superadmin' || req.user?.role === 'gym_admin') return;
    if (!req.user?.contact || canonicalContact(req.user.contact) !== canonicalContact(contact)) {
      throw new ForbiddenException('You can only access your own orders.');
    }
  }
}
