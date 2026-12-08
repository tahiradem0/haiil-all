import { Controller, Get, Param } from '@nestjs/common';
import { AiCoreService } from './ai-core.service';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('ai-core')
export class AiCoreController {
  constructor(private readonly aiCoreService: AiCoreService) {}

  @Roles('member', 'gym_admin', 'superadmin')
  @Get('daily-plan/:userId')
  async getDailyPlan(@Param('userId') userId: string) {
    return await this.aiCoreService.getDailyPlan(userId);
  }
}
