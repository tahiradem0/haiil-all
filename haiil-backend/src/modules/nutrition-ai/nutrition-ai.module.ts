import { Module } from '@nestjs/common';
import { NutritionAIController } from './nutrition-ai.controller';
import { PrismaService } from '../../prisma.service';

@Module({
  controllers: [NutritionAIController],
  providers: [PrismaService],
  exports: []
})
export class NutritionAIModule {}
