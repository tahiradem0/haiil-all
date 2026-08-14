import { Controller, Get, Post, Body, Param, Put } from '@nestjs/common';
import { AffiliatesService } from './affiliates.service';

@Controller('affiliates')
export class AffiliatesController {
  constructor(private readonly affiliatesService: AffiliatesService) {}

  @Post('register')
  async register(@Body('appUserId') appUserId: string) {
    return this.affiliatesService.registerAffiliate(appUserId);
  }

  @Get('me/:appUserId')
  async getMyDetails(@Param('appUserId') appUserId: string) {
    return this.affiliatesService.getAffiliateDetails(appUserId);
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
}
