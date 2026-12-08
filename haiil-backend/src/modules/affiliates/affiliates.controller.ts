import { Controller, Get, Post, Body, Param, Put, Delete, UseInterceptors, UploadedFile, BadRequestException, Req, ForbiddenException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { v2 as cloudinary } from 'cloudinary';
import { AffiliatesService } from './affiliates.service';
import * as stream from 'stream';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('affiliates')
export class AffiliatesController {
  constructor(private readonly affiliatesService: AffiliatesService) {}

  @Public()
  @Get('rules')
  async getRules() {
    return this.affiliatesService.getCommissionRules();
  }

  @Public()
  @Get('materials')
  async getMaterials() {
    return this.affiliatesService.getAllMaterials();
  }

  @Roles('affiliate')
  @Post('register')
  async register(@Body('appUserId') appUserId: string, @Req() req: any) {
    this.assertSelf(req, appUserId);
    return this.affiliatesService.registerAffiliate(appUserId);
  }

  @Roles('affiliate')
  @Get('me/:appUserId')
  async getMyDetails(@Param('appUserId') appUserId: string, @Req() req: any) {
    this.assertSelf(req, appUserId);
    return this.affiliatesService.getAffiliateDetails(appUserId);
  }

  @Roles('affiliate')
  @Post('withdraw/:appUserId')
  async requestWithdrawal(
    @Param('appUserId') appUserId: string,
    @Body() body: { amount: number, method: string, accountInfo: string },
    @Req() req: any,
  ) {
    this.assertSelf(req, appUserId);
    return this.affiliatesService.requestWithdrawal(appUserId, body);
  }

  private assertSelf(req: any, appUserId: string) {
    if (req.user?.role === 'superadmin') return;
    if (!req.user?.id || req.user.id !== appUserId) {
      throw new ForbiddenException('You can only access your own affiliate account.');
    }
  }
}

@Controller('admin/affiliates')
@Roles('superadmin')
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
  @Post('materials/upload')
  @UseInterceptors(FileInterceptor('file'))
  async uploadMaterialFile(@UploadedFile() file: any) {
    if (!file) throw new BadRequestException('No file provided');
    
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        { resource_type: 'auto', folder: 'haiil_affiliates' },
        (error, result) => {
          if (error || !result) return reject(new BadRequestException('Upload failed'));
          resolve({ url: result.secure_url });
        }
      );
      const readable = new stream.PassThrough();
      readable.end(file.buffer);
      readable.pipe(uploadStream);
    });
  }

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
