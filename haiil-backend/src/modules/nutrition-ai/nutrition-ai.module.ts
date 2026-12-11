import { Module } from '@nestjs/common';
import { NutritionAIController, AlgorithmSwapController } from './nutrition-ai.controller';
import { NutritionSwapService } from './nutrition-swap.service';
import { DeepSeekNutritionService } from './deepseek-nutrition.service';
import { PrismaService } from '../../prisma.service';

@Module({
  controllers: [NutritionAIController, AlgorithmSwapController],
  providers: [PrismaService, NutritionSwapService, DeepSeekNutritionService],
  exports: [NutritionSwapService, DeepSeekNutritionService],
})
export class NutritionAIModule {}
