import { Controller, Get, Post, Put, Delete, Body, Param } from '@nestjs/common';
import { AdminService } from './admin.service';

@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('gym-os-stats')
  getGymOsStats() {
    return this.adminService.getGymOsStats();
  }

  @Get('gyms')
  getAllGyms() {
    return this.adminService.getAllGyms();
  }

  @Get('dashboard')
  getDashboardStats() {
    return this.adminService.getDashboardStats();
  }

  @Get('users-app-stats')
  getUsersAppStats() {
    return this.adminService.getUsersAppStats();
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
}
