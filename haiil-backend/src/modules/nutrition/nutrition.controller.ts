import { Controller, Get, Param } from '@nestjs/common';
import { NutritionService } from './nutrition.service';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('nutrition')
export class NutritionController {
  constructor(private readonly nutritionService: NutritionService) {}

  @Roles('member', 'gym_admin', 'superadmin')
  @Get('suggestions/:userId')
  getSuggestions(@Param('userId') userId: string) {
    return this.nutritionService.getSuggestedMeals(userId);
  }
}
