import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { AiCoreService } from './ai-core.service';

@Controller('ai-core')
export class AiCoreController {
  constructor(private readonly aiCoreService: AiCoreService) {}

  @Get('daily-plan/:userId')
  async getDailyPlan(@Param('userId') userId: string) {
    return await this.aiCoreService.getDailyPlan(userId);
  }
}
