import { Controller, Get, Post, Put, Delete, Body, Param, Req } from '@nestjs/common';
import { GamificationService } from './gamification.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { assertOwnUserId } from '../../common/utils/ownership.util';

@Controller('admin/gamification')
@Roles('superadmin', 'gym_admin')
export class GamificationController {
  constructor(private readonly gamificationService: GamificationService) {}

  @Get('rules')
  getRules(@Req() req: any) {
    return this.gamificationService.getRules(req.user);
  }

  @Post('rules')
  createRule(
    @Body('title') title: string,
    @Body('targetDays') targetDays: number,
    @Body('reward') reward: string,
    @Body('gymId') gymId: string | undefined,
    @Req() req: any,
  ) {
    return this.gamificationService.createRule(title, targetDays, reward, gymId || undefined, req.user);
  }

  @Put('rules/:id')
  updateRule(@Param('id') id: string, @Body() updates: any, @Req() req: any) {
    return this.gamificationService.updateRule(id, updates, req.user);
  }

  @Delete('rules/:id')
  deleteRule(@Param('id') id: string, @Req() req: any) {
    return this.gamificationService.deleteRule(id, req.user);
  }

  @Get('logs')
  getLogs(@Req() req: any) {
    return this.gamificationService.getRewardLogs(req.user);
  }

  @Put('logs/:id/delivery')
  toggleDeliveryStatus(@Param('id') id: string, @Body('isDelivered') isDelivered: boolean, @Req() req: any) {
    return this.gamificationService.toggleDeliveryStatus(id, isDelivered, req.user);
  }

  @Roles('member', 'gym_admin', 'superadmin', 'affiliate')
  @Get('next-reward/:userId')
  getNextReward(@Param('userId') userId: string, @Req() req: any) {
    assertOwnUserId(req?.user, userId, 'You can only view your own reward progress.');
    return this.gamificationService.getNextRewardForUser(userId);
  }
}
