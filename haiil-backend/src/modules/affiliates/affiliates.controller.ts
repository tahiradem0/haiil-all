import { Controller, Get, Post, Body, Param, Put, Delete } from '@nestjs/common';
import { AffiliatesService } from './affiliates.service';

@Controller('affiliates')
export class AffiliatesController {
  constructor(private readonly affiliatesService: AffiliatesService) {}

  @Post('register')
  async register(@Body('appUserId') appUserId: string) {
    return this.affiliatesService.registerAffiliate(appUserId);
  }

  @Get('rules')
  async getRules() {
    return this.affiliatesService.getCommissionRules();
  }

  @Get('materials')
  async getMaterials() {
    return this.affiliatesService.getAllMaterials();
  }

  @Get('me/:appUserId')
  async getMyDetails(@Param('appUserId') appUserId: string) {
    return this.affiliatesService.getAffiliateDetails(appUserId);
  }

  @Post('withdraw/:appUserId')
  async requestWithdrawal(
    @Param('appUserId') appUserId: string,
    @Body() body: { amount: number, method: string, accountInfo: string }
  ) {
    return this.affiliatesService.requestWithdrawal(appUserId, body);
  }
}

@Controller('admin/affiliates')
export class AdminAffiliatesController {
  constructor(private readonly affiliatesService: AffiliatesService) {}

  @Get()
  async getAllAffiliates() {
    return this.affiliatesService.getAllAffiliates();
  }

  @Put(':id/status')
  async updateStatus(@Param('id') id: string, @Body('status') status: string) {
    return this.affiliatesService.updateAffiliateStatus(id, status);
  }

  @Get('rules')
  async getRules() {
    return this.affiliatesService.getCommissionRules();
  }

  @Post('rules')
  async createRule(@Body() body: any) {
    return this.affiliatesService.createCommissionRule(body);
  }

  @Put('rules/:id')
  async updateRule(@Param('id') id: string, @Body() body: any) {
    return this.affiliatesService.updateCommissionRule(id, body);
  }

  @Get('withdrawals')
  async getAllWithdrawals() {
    return this.affiliatesService.getAllWithdrawals();
  }

  @Put('withdrawals/:id/status')
  async processWithdrawal(@Param('id') id: string, @Body('status') status: string) {
    return this.affiliatesService.processWithdrawal(id, status);
  }

  // Marketing Materials
  @Get('materials')
  async getAllMaterials() {
    return this.affiliatesService.getAllMaterials();
  }

  @Post('materials')
  async createMaterial(@Body() body: any) {
    return this.affiliatesService.createMaterial(body);
  }

  @Put('materials/:id')
  async updateMaterial(@Param('id') id: string, @Body() body: any) {
    return this.affiliatesService.updateMaterial(id, body);
  }

  @Delete('materials/:id')
  async deleteMaterial(@Param('id') id: string) {
    return this.affiliatesService.deleteMaterial(id);
  }
}
