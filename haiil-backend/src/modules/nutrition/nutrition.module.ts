import { Module } from '@nestjs/common';
import { NutritionController } from './nutrition.controller';
import { NutritionService } from './nutrition.service';
import { NutritionOrdersController } from './nutrition-orders.controller';
import { NutritionOrdersService } from './nutrition-orders.service';
import { PrismaService } from '../../prisma.service';

@Module({
  imports: [],
  controllers: [NutritionController, NutritionOrdersController],
  providers: [NutritionService, NutritionOrdersService, PrismaService],
  exports: [NutritionService, NutritionOrdersService]
})
export class NutritionModule {}
