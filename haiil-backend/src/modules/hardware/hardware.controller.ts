import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import { HardwareService } from './hardware.service';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { DeviceKeyGuard } from '../../common/guards/device-key.guard';

@Controller('hardware')
export class HardwareController {
  constructor(private readonly hardwareService: HardwareService) {}

  @Public()
  @UseGuards(DeviceKeyGuard)
  @Get('active-users')
  async getActiveUsers(@Query('gymId') gymId: string) {
    if (!gymId) return [];
    return this.hardwareService.getActiveUsers(gymId);
  }

  @Public()
  @UseGuards(DeviceKeyGuard)
  @Post('door/qr-check-in')
  async logCheckIn(@Body() body: { gymId: string; userId: string }) {
    return this.hardwareService.logCheckIn(body.gymId, body.userId);
  }

  @Public()
  @UseGuards(DeviceKeyGuard)
  @Post('door/validate-qr')
  async validateQr(@Body() body: { gymId?: string; qrPayload?: string; token?: string }) {
    return this.hardwareService.validateQr(body.gymId || '', body.qrPayload || body.token || '');
  }

  @Public()
  @UseGuards(DeviceKeyGuard)
  @Get('door-status')
  getDoorStatus(@Query('gymId') gymId: string) {
    if (!gymId) return { status: 'LOCKED' };
    return this.hardwareService.getDoorStatus(gymId);
  }

  @Roles('superadmin', 'gym_admin')
  @Post('trigger-unlock')
  triggerUnlock(@Body() body: { gymId: string }, @Req() req: any) {
    if (req.user?.role !== 'superadmin' && req.user?.gymId !== body.gymId) {
      throw new ForbiddenException('You can only unlock your own gym.');
    }
    return this.hardwareService.triggerUnlock(body.gymId, req.user);
  }
}
