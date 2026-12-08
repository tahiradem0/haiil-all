import { Controller, Get, Post, Put, Delete, Body, Param, Query } from '@nestjs/common';
import { MarketplaceService } from './marketplace.service';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('market')
export class MarketplaceController {
  constructor(private readonly marketplaceService: MarketplaceService) {}

  @Roles('superadmin')
  @Get('admin/analytics')
  async getAnalytics() {
    return this.marketplaceService.getAnalytics();
  }

  @Public()
  @Get('products')
  async getProducts(
    @Query('category') category?: string,
    @Query('isB2BOnly') isB2BOnly?: string,
  ) {
    const isB2B = isB2BOnly ? isB2BOnly === 'true' : undefined;
    return this.marketplaceService.getAllProducts({ category, isB2BOnly: isB2B });
  }

  @Public()
  @Get('products/:id')
  async getProduct(@Param('id') id: string) {
    return this.marketplaceService.getProductById(id);
  }

  @Public()
  @Get('settings/:key')
  async getPublicSetting(@Param('key') key: string) {
    return this.marketplaceService.getPublicSetting(key);
  }

  @Roles('superadmin')
  @Post('admin/products')
  async createProduct(@Body() data: any) {
    return this.marketplaceService.createProduct(data);
  }

  @Roles('superadmin')
  @Put('admin/products/:id')
  async updateProduct(@Param('id') id: string, @Body() data: any) {
    return this.marketplaceService.updateProduct(id, data);
  }

  @Roles('superadmin')
  @Delete('admin/products/:id')
  async deleteProduct(@Param('id') id: string) {
    return this.marketplaceService.deleteProduct(id);
  }

  @Public()
  @Post('checkout')
  async checkout(@Body() data: any) {
    return this.marketplaceService.createOrder(data);
  }

  @Public()
  @Post('checkout/chapa-webhook')
  async chapaWebhook(@Body() data: any) {
    if (data?.tx_ref) {
      await this.marketplaceService
        .verifyChapaPayment(data.tx_ref)
        .catch(() => null);
    }
    return { status: 'ok' };
  }

  @Public()
  @Get('checkout/verify/:txRef')
  async verifyPayment(@Param('txRef') txRef: string) {
    return this.marketplaceService.verifyChapaPayment(txRef);
  }

  @Roles('superadmin')
  @Get('orders')
  async getOrders(@Query('buyerId') buyerId?: string) {
    return this.marketplaceService.getOrders({ buyerId });
  }

  @Roles('superadmin')
  @Put('admin/orders/:id/status')
  async updateOrderStatus(@Param('id') id: string, @Body('status') status: string) {
    return this.marketplaceService.updateOrderStatus(id, status);
  }
}
