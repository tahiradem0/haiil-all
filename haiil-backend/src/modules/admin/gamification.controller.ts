import { Controller, Get, Post, Put, Delete, Body, Param } from '@nestjs/common';
import { GamificationService } from './gamification.service';

@Controller('admin/gamification')
export class GamificationController {
  constructor(private readonly gamificationService: GamificationService) {}

  @Get('rules')
  getRules() {
    return this.gamificationService.getRules();
  }

  @Post('rules')
  createRule(
    @Body('title') title: string,
    @Body('targetDays') targetDays: number,
    @Body('reward') reward: string,
    @Body('gymId') gymId?: string,
  ) {
    return this.gamificationService.createRule(title, targetDays, reward, gymId || undefined);
  }

  @Put('rules/:id')
  updateRule(@Param('id') id: string, @Body() updates: any) {
    return this.gamificationService.updateRule(id, updates);
  }

  @Delete('rules/:id')
  deleteRule(@Param('id') id: string) {
    return this.gamificationService.deleteRule(id);
  }

  @Get('logs')
  getLogs() {
    return this.gamificationService.getRewardLogs();
  }

  @Put('logs/:id/delivery')
  toggleDeliveryStatus(@Param('id') id: string, @Body('isDelivered') isDelivered: boolean) {
    return this.gamificationService.toggleDeliveryStatus(id, isDelivered);
  }

  @Get('next-reward/:userId')
  getNextReward(@Param('userId') userId: string) {
    return this.gamificationService.getNextRewardForUser(userId);
  }
}
