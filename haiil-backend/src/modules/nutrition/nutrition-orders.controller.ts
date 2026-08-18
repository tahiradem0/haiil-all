import { Controller, Get, Post, Put, Body, Param, Query, Header } from '@nestjs/common';
import { NutritionOrdersService } from './nutrition-orders.service';

@Controller('nutrition/orders')
export class NutritionOrdersController {
  constructor(private readonly ordersService: NutritionOrdersService) {}

  @Post()
  async createOrder(@Body() data: any) {
    return this.ordersService.createOrder(data);
  }

  @Post(':id/pay-chapa')
  async initializeChapaPayment(
    @Param('id') id: string,
    @Body('returnUrl') returnUrl?: string
  ) {
    return this.ordersService.initializeChapaPayment(id, returnUrl);
  }

  @Post('chapa-webhook')
  async chapaWebhook(@Body() data: any) {
    // Chapa sends webhook on success
    if (data && data.tx_ref) {
      await this.ordersService.verifyChapaPayment(data.tx_ref);
    }
    return { status: 'ok' };
  }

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

  @Get('chapa-verify/:txRef')
  async verifyChapaPayment(@Param('txRef') txRef: string) {
    return this.ordersService.verifyChapaPayment(txRef);
  }

  @Get('mine/:contact')
  async getMyOrders(@Param('contact') contact: string) {
    return this.ordersService.getOrdersByContact(contact);
  }

  @Get('active/:contact')
  async getActiveDelivery(@Param('contact') contact: string) {
    return this.ordersService.getActiveDelivery(contact);
  }

  @Get()
  async getAllOrders() {
    return this.ordersService.getAllOrders();
  }

  @Put(':id/status')
  async updateOrderStatus(
    @Param('id') id: string,
    @Body('status') status: string
  ) {
    return this.ordersService.updateOrderStatus(id, status);
  }
}
