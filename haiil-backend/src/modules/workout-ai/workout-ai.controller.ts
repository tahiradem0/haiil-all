import { Controller, Post, Get, Query } from '@nestjs/common';
import { WorkoutAiService } from './workout-ai.service';

@Controller('workout-ai')
export class WorkoutAiController {
  constructor(private readonly workoutAiService: WorkoutAiService) {}

  @Post('generate')
  async generateWorkout(@Query('contact') contact: string) {
    try {
      return await this.workoutAiService.generateWorkout(contact);
    } catch (error: any) {
      return { 
        statusCode: 500, 
        message: error.message || 'Internal server error',
        stack: error.stack,
        details: 'Debugging production 500 error'
      };
    }
  }

  @Get('today')
  async getTodayWorkout(@Query('contact') contact: string) {
    return this.workoutAiService.getTodayWorkout(contact);
  }
}
