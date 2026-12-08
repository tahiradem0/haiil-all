import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { JwtService } from '@nestjs/jwt';
import { AdminService } from './admin.service';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('admin')
@Roles('superadmin', 'gym_admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly jwtService: JwtService,
  ) {}

  @Public()
  @Post('super-login')
  superLogin(@Body() body: any) {
    const email = process.env.SUPERADMIN_EMAIL;
    const pass = process.env.SUPERADMIN_PASSWORD;

    if (!email || !pass) {
      throw new UnauthorizedException(
        'Super admin credentials not configured on the server.',
      );
    }

    const cleanEmail = String(body?.email || '').trim().toLowerCase();
    const cleanPass = String(body?.password || '');
    const emailLeft = Buffer.from(cleanEmail);
    const emailRight = Buffer.from(email.trim().toLowerCase());
    const passLeft = Buffer.from(cleanPass);
    const passRight = Buffer.from(pass);

    const emailOk =
      emailLeft.length === emailRight.length &&
      crypto.timingSafeEqual(emailLeft, emailRight);
    const passOk =
      passLeft.length === passRight.length &&
      crypto.timingSafeEqual(passLeft, passRight);

    if (emailOk && passOk) {
      return {
        access_token: this.jwtService.sign({
          sub: 'superadmin',
          email,
          role: 'superadmin',
        }),
        success: true,
      };
    }
    throw new UnauthorizedException('Invalid credentials');
  }

  @Roles('superadmin')
  @Get('gym-os-stats')
  getGymOsStats() {
    return this.adminService.getGymOsStats();
  }

  @Public()
  @Get('payment-mode')
  getPaymentMode() {
    return this.adminService.getPaymentConfig();
  }

  @Roles('superadmin')
  @Get('settings')
  getAllSettings() {
    return this.adminService.getAllSettings();
  }

  @Roles('superadmin')
  @Get('settings/:key')
  getSystemSetting(@Param('key') key: string) {
    return this.adminService.getSystemSetting(key);
  }

  @Roles('superadmin')
  @Put('settings/:key')
  updateSystemSetting(@Param('key') key: string, @Body('value') value: string) {
    return this.adminService.updateSystemSetting(key, value);
  }

  @Public()
  @Get('gyms/public')
  getPublicGyms() {
    return this.adminService.getPublicGyms();
  }

  @Roles('superadmin')
  @Get('gyms')
  getAllGyms() {
    return this.adminService.getAllGyms();
  }

  @Roles('superadmin')
  @Put('gym/:gymId/rate')
  rateGym(@Param('gymId') gymId: string, @Body('rating') rating: number) {
    return this.adminService.rateGym(gymId, rating);
  }

  @Roles('superadmin')
  @Get('dashboard')
  getDashboardStats() {
    return this.adminService.getDashboardStats();
  }

  @Roles('superadmin')
  @Get('users-app-stats')
  getUsersAppStats() {
    return this.adminService.getUsersAppStats();
  }

  @Roles('superadmin')
  @Get('users/:userId/ecosystem-profile')
  getUserEcosystemProfile(@Param('userId') userId: string) {
    return this.adminService.getUserEcosystemProfile(userId);
  }

  // Equipment endpoints for Tenant Gym OS App
  @Get('gym/:gymId/equipment')
  getGymEquipment(@Param('gymId') gymId: string) {
    return this.adminService.getGymEquipment(gymId);
  }

  @Post('gym/:gymId/equipment')
  addGymEquipment(@Param('gymId') gymId: string, @Body() body: any) {
    return this.adminService.addGymEquipment(gymId, body);
  }

  @Put('equipment/:id/status')
  updateEquipmentStatus(@Param('id') id: string, @Body() body: any, @Req() req: any) {
    return this.adminService.updateEquipmentStatus(id, body, req.user);
  }

  @Delete('equipment/:id')
  deleteEquipment(@Param('id') id: string, @Req() req: any) {
    return this.adminService.deleteEquipment(id, req.user);
  }

  // --- System Equipment ---
  @Roles('superadmin', 'gym_admin')
  @Get('system-equipment')
  getSystemEquipment() {
    return this.adminService.getSystemEquipment();
  }

  @Roles('superadmin')
  @Post('system-equipment')
  addSystemEquipment(@Body() body: any) {
    return this.adminService.addSystemEquipment(body);
  }

  @Roles('superadmin')
  @Delete('system-equipment/:id')
  deleteSystemEquipment(@Param('id') id: string) {
    return this.adminService.deleteSystemEquipment(id);
  }

  // --- Equipment Requests ---
  @Get('gym/:gymId/equipment-requests')
  getEquipmentRequestsByGym(@Param('gymId') gymId: string) {
    return this.adminService.getEquipmentRequestsByGym(gymId);
  }

  @Roles('superadmin')
  @Get('equipment-requests')
  getAllEquipmentRequests() {
    return this.adminService.getAllEquipmentRequests();
  }

  @Post('gym/:gymId/equipment-requests')
  createEquipmentRequest(@Param('gymId') gymId: string, @Body() body: any) {
    return this.adminService.createEquipmentRequest(gymId, body);
  }

  @Roles('superadmin')
  @Put('equipment-requests/:id/status')
  updateEquipmentRequestStatus(
    @Param('id') id: string,
    @Body('status') status: string,
  ) {
    return this.adminService.updateEquipmentRequestStatus(id, status);
  }

  @Roles('superadmin')
  @Delete('gym/:id')
  deleteGym(@Param('id') id: string) {
    return this.adminService.deleteGym(id);
  }
}
