import { Controller, Get, Param, Req } from '@nestjs/common';
import { WorkoutsService } from './workouts.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { assertOwnUserId } from '../../common/utils/ownership.util';

@Controller('workouts')
export class WorkoutsController {
  constructor(private readonly workoutsService: WorkoutsService) {}

  @Roles('member', 'gym_admin', 'superadmin')
  @Get('suggestions/:userId')
  getSuggestions(@Param('userId') userId: string, @Req() req?: any) {
    assertOwnUserId(req?.user, userId, 'You can only view your own workout suggestions.');
    return this.workoutsService.getSuggestedWorkouts(userId);
  }
}
