import { Controller, Post, Get, Query } from '@nestjs/common';
import { WorkoutAiService } from './workout-ai.service';

@Controller('workout-ai')
export class WorkoutAiController {
  constructor(private readonly workoutAiService: WorkoutAiService) {}

  @Post('generate')
  async generateWorkout(@Query('contact') contact: string) {
    return this.workoutAiService.generateWorkout(contact);
  }

  @Get('today')
  async getTodayWorkout(@Query('contact') contact: string) {
    return this.workoutAiService.getTodayWorkout(contact);
  }
}
