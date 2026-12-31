import { Controller, Get, Param, Req } from '@nestjs/common';
import { AiCoreService } from './ai-core.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { assertOwnUserId } from '../../common/utils/ownership.util';

@Controller('ai-core')
export class AiCoreController {
  constructor(private readonly aiCoreService: AiCoreService) {}

  @Roles('member', 'gym_admin', 'superadmin')
  @Get('daily-plan/:userId')
  async getDailyPlan(@Param('userId') userId: string, @Req() req?: any) {
    assertOwnUserId(req?.user, userId, 'You can only view your own daily plan.');
    return await this.aiCoreService.getDailyPlan(userId);
  }
}
