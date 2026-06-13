import { Controller, Get, Post, Put, Delete, Body, Param, Query } from '@nestjs/common';
import { MarketplaceService } from './marketplace.service';

@Controller('market')
export class MarketplaceController {
  constructor(private readonly marketplaceService: MarketplaceService) {}

  @Get('admin/analytics')
  async getAnalytics() {
    return this.marketplaceService.getAnalytics();
  }

  @Get('products')
  async getProducts(
    @Query('category') category?: string,
    @Query('isB2BOnly') isB2BOnly?: string,
  ) {
    const isB2B = isB2BOnly ? isB2BOnly === 'true' : undefined;
    return this.marketplaceService.getAllProducts({ category, isB2BOnly: isB2B });
  }

  @Get('products/:id')
  async getProduct(@Param('id') id: string) {
    return this.marketplaceService.getProductById(id);
  }

  @Post('admin/products')
  async createProduct(@Body() data: any) {
    return this.marketplaceService.createProduct(data);
  }

  @Put('admin/products/:id')
  async updateProduct(@Param('id') id: string, @Body() data: any) {
    return this.marketplaceService.updateProduct(id, data);
  }

  @Delete('admin/products/:id')
  async deleteProduct(@Param('id') id: string) {
    return this.marketplaceService.deleteProduct(id);
  }

  @Post('checkout')
  async checkout(@Body() data: any) {
    return this.marketplaceService.createOrder(data);
  }

  @Get('checkout/verify/:txRef')
  async verifyPayment(@Param('txRef') txRef: string) {
    return this.marketplaceService.verifyChapaPayment(txRef);
  }

  @Get('orders')
  async getOrders(@Query('buyerId') buyerId?: string) {
    return this.marketplaceService.getOrders({ buyerId });
  }

  @Put('admin/orders/:id/status')
  async updateOrderStatus(@Param('id') id: string, @Body('status') status: string) {
    return this.marketplaceService.updateOrderStatus(id, status);
  }
}

