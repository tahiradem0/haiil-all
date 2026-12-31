import { Controller, Get, Param, Req } from '@nestjs/common';
import { NutritionService } from './nutrition.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { assertOwnUserId } from '../../common/utils/ownership.util';

@Controller('nutrition')
export class NutritionController {
  constructor(private readonly nutritionService: NutritionService) {}

  @Roles('member', 'gym_admin', 'superadmin')
  @Get('suggestions/:userId')
  getSuggestions(@Param('userId') userId: string, @Req() req?: any) {
    assertOwnUserId(req?.user, userId, 'You can only view your own meal suggestions.');
    return this.nutritionService.getSuggestedMeals(userId);
  }
}
