import { Controller, Post, Get, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { WorkoutAiService } from './workout-ai.service';
import fetch from 'node-fetch';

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

  @Get('image')
  async proxyImage(@Query('id') id: string, @Res() res: Response) {
    try {
      const targetUrl = `https://exercisedb.p.rapidapi.com/image?exerciseId=${id}&resolution=180&ext=.gif`;
      const response = await fetch(targetUrl, {
        headers: {
          'x-rapidapi-key': process.env.RAPIDAPI_KEY || '',
          'x-rapidapi-host': 'exercisedb.p.rapidapi.com'
        }
      });
      
      res.setHeader('Content-Type', 'image/gif');
      res.setHeader('Cache-Control', 'public, max-age=31536000');
      if (response.body) {
        response.body.pipe(res);
      } else {
        res.status(500).send('No body in response');
      }
    } catch (e) {
      res.status(500).send('Failed to fetch image');
    }
  }
}
