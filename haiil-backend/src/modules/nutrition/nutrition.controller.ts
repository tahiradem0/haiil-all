import { Controller, Get, Param } from '@nestjs/common';
import { NutritionService } from './nutrition.service';

@Controller('nutrition')
export class NutritionController {
  constructor(private readonly nutritionService: NutritionService) {}

  @Get('suggestions/:userId')
  getSuggestions(@Param('userId') userId: string) {
    return this.nutritionService.getSuggestedMeals(userId);
  }
}
