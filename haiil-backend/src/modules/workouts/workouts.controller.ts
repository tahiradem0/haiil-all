import { Controller, Get, Param } from '@nestjs/common';
import { WorkoutsService } from './workouts.service';

@Controller('workouts')
export class WorkoutsController {
  constructor(private readonly workoutsService: WorkoutsService) {}

  @Get('suggestions/:userId')
  getSuggestions(@Param('userId') userId: string) {
    return this.workoutsService.getSuggestedWorkouts(userId);
  }
}
