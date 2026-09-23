import { Controller, Get, Post, Put, Delete, Body, Param, UnauthorizedException } from '@nestjs/common';
import { AdminService } from './admin.service';

@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Post('super-login')
  superLogin(@Body() body: any) {
    const email = process.env.SUPERADMIN_EMAIL;
    const pass = process.env.SUPERADMIN_PASSWORD;
    
    if (!email || !pass) {
      throw new UnauthorizedException('Super admin credentials not configured on the server.');
    }
    
    if (body.email === email && body.password === pass) {
      return { access_token: 'super_admin_token_mock', success: true };
    }
    throw new UnauthorizedException('Invalid credentials');
  }

  @Get('gym-os-stats')
  getGymOsStats() {
    return this.adminService.getGymOsStats();
  }

  @Get('settings/:key')
  getSystemSetting(@Param('key') key: string) {
    return this.adminService.getSystemSetting(key);
  }

  @Put('settings/:key')
  updateSystemSetting(@Param('key') key: string, @Body('value') value: string) {
    return this.adminService.updateSystemSetting(key, value);
  }

  @Get('gyms')
  getAllGyms() {
    return this.adminService.getAllGyms();
  }

  @Put('gym/:gymId/rate')
  rateGym(@Param('gymId') gymId: string, @Body('rating') rating: number) {
    return this.adminService.rateGym(gymId, rating);
  }

  @Get('dashboard')
  getDashboardStats() {
    return this.adminService.getDashboardStats();
  }

  @Get('users-app-stats')
  getUsersAppStats() {
    return this.adminService.getUsersAppStats();
  }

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
  updateEquipmentStatus(@Param('id') id: string, @Body() body: any) {
    return this.adminService.updateEquipmentStatus(id, body);
  }

  @Delete('equipment/:id')
  deleteEquipment(@Param('id') id: string) {
    return this.adminService.deleteEquipment(id);
  }

  // --- System Equipment ---
  @Get('system-equipment')
  getSystemEquipment() {
    return this.adminService.getSystemEquipment();
  }

  @Post('system-equipment')
  addSystemEquipment(@Body() body: any) {
    return this.adminService.addSystemEquipment(body);
  }

  @Delete('system-equipment/:id')
  deleteSystemEquipment(@Param('id') id: string) {
    return this.adminService.deleteSystemEquipment(id);
  }

  // --- Equipment Requests ---
  @Get('gym/:gymId/equipment-requests')
  getEquipmentRequestsByGym(@Param('gymId') gymId: string) {
    return this.adminService.getEquipmentRequestsByGym(gymId);
  }

  @Get('equipment-requests')
  getAllEquipmentRequests() {
    return this.adminService.getAllEquipmentRequests();
  }

  @Post('gym/:gymId/equipment-requests')
  createEquipmentRequest(@Param('gymId') gymId: string, @Body() body: any) {
    return this.adminService.createEquipmentRequest(gymId, body);
  }

  @Put('equipment-requests/:id/status')
  updateEquipmentRequestStatus(@Param('id') id: string, @Body('status') status: string) {
    return this.adminService.updateEquipmentRequestStatus(id, status);
  }

  @Delete('gym/:id')
  deleteGym(@Param('id') id: string) {
    return this.adminService.deleteGym(id);
  }
}
