import { Controller, Get, Post, Body, Query } from '@nestjs/common';
import { HardwareService } from './hardware.service';

@Controller('hardware')
export class HardwareController {
  constructor(private readonly hardwareService: HardwareService) {}

  @Get('active-users')
  async getActiveUsers(@Query('gymId') gymId: string) {
    if (!gymId) return [];
    return this.hardwareService.getActiveUsers(gymId);
  }

  @Post('door/qr-check-in')
  async logCheckIn(@Body() body: { gymId: string; userId: string }) {
    return this.hardwareService.logCheckIn(body.gymId, body.userId);
  }

  @Post('door/validate-qr')
  async validateQr(@Body() body: { gymId?: string; qrPayload?: string; token?: string }) {
    return this.hardwareService.validateQr(body.gymId || '', body.qrPayload || body.token || '');
  }

  @Get('door-status')
  getDoorStatus(@Query('gymId') gymId: string) {
    if (!gymId) return { status: 'LOCKED' };
    return this.hardwareService.getDoorStatus(gymId);
  }

  @Post('trigger-unlock')
  triggerUnlock(@Body() body: { gymId: string }) {
    return this.hardwareService.triggerUnlock(body.gymId);
  }
}
