import { Module } from '@nestjs/common';
import { NutritionAIController, AlgorithmSwapController } from './nutrition-ai.controller';
import { NutritionSwapService } from './nutrition-swap.service';
import { PrismaService } from '../../prisma.service';

@Module({
  controllers: [NutritionAIController, AlgorithmSwapController],
  providers: [PrismaService, NutritionSwapService],
  exports: [NutritionSwapService],
})
export class NutritionAIModule {}
