import { Controller, Get, Param } from '@nestjs/common';
import { WorkoutsService } from './workouts.service';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('workouts')
export class WorkoutsController {
  constructor(private readonly workoutsService: WorkoutsService) {}

  @Roles('member', 'gym_admin', 'superadmin')
  @Get('suggestions/:userId')
  getSuggestions(@Param('userId') userId: string) {
    return this.workoutsService.getSuggestedWorkouts(userId);
  }
}
