import { Controller, Post, Get, Query, Res, Body, Param, Req } from '@nestjs/common';
import type { Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';
import { WorkoutAiService } from './workout-ai.service';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import fetch from 'node-fetch';

@Controller('workout-ai')
export class WorkoutAiController {
  private readonly gifCacheDir = path.join(process.cwd(), 'uploads', 'gif-cache');

  constructor(private readonly workoutAiService: WorkoutAiService) {
    try {
      fs.mkdirSync(this.gifCacheDir, { recursive: true });
    } catch {
      // Ignore if directory already exists or read-only
    }
  }

  @Roles('member', 'gym_admin', 'superadmin')
  @Post('generate')
  async generateWorkout(
    @Query('contact') contact: string,
    @Body('contact') bodyContact?: string,
    @Req() req?: any,
  ) {
    return this.workoutAiService.generateWorkout(contact || bodyContact || req?.user?.contact || '');
  }

  @Roles('member', 'gym_admin', 'superadmin')
  @Get('today')
  async getTodayWorkout(@Query('contact') contact: string, @Req() req?: any) {
    return this.workoutAiService.getTodayWorkout(contact || req?.user?.contact || '');
  }

  @Roles('member', 'gym_admin', 'superadmin')
  @Post('log')
  async logWorkout(@Body() body: any, @Req() req?: any) {
    const payload = {
      ...(body || {}),
      contact: body?.contact || (req?.user?.role === 'member' ? req?.user?.contact : undefined),
    };
    return this.workoutAiService.logWorkout(payload);
  }

  @Roles('member', 'gym_admin', 'superadmin')
  @Get('history')
  async getWorkoutHistory(@Query('contact') contact: string, @Req() req?: any) {
    return this.workoutAiService.getHistory(contact || req?.user?.contact || '');
  }

  @Public()
  @Get('gif/:exerciseId')
  async proxyGif(@Param('exerciseId') exerciseId: string, @Res() res: Response) {
    return this.serveExerciseGif(exerciseId, res);
  }

  @Public()
  @Get('image')
  async proxyImage(@Query('id') id: string, @Res() res: Response) {
    return this.serveExerciseGif(id, res);
  }

  private async serveExerciseGif(rawId: string, res: Response) {
    const cleanId = String(rawId || '').replace(/[^0-9a-zA-Z_-]/g, '');
    if (!cleanId) return res.status(400).send('Invalid exercise ID');

    const sendGifBuffer = (buf: Buffer) => {
      res.setHeader('Content-Type', 'image/gif');
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Access-Control-Allow-Origin', '*');
      return res.send(buf);
    };

    try {
      const localPath = path.join(this.gifCacheDir, `${cleanId}.gif`);
      if (fs.existsSync(localPath) && fs.statSync(localPath).size > 500) {
        const cached = fs.readFileSync(localPath);
        return sendGifBuffer(cached);
      }

      const rapidKey = (process.env.RAPIDAPI_KEY || '').trim();
      if (rapidKey) {
        const rapidUrl = `https://exercisedb.p.rapidapi.com/image?exerciseId=${encodeURIComponent(cleanId)}&resolution=180&ext=.gif`;
        const upstream = await fetch(rapidUrl, {
          headers: {
            'x-rapidapi-key': rapidKey,
            'x-rapidapi-host': 'exercisedb.p.rapidapi.com',
          },
        }).catch(() => null);
        if (upstream && upstream.ok) {
          const buf = Buffer.from(await upstream.arrayBuffer());
          if (buf.length > 500) {
            try { fs.writeFileSync(localPath, buf); } catch {}
            return sendGifBuffer(buf);
          }
        }
      }

      // Secondary public ExerciseDB CDN fallback
      const cdnRes = await fetch(`https://v2.exercisedb.io/image/${encodeURIComponent(cleanId)}`).catch(() => null);
      if (cdnRes && cdnRes.ok) {
        const buf = Buffer.from(await cdnRes.arrayBuffer());
        if (buf.length > 500) {
          try { fs.writeFileSync(localPath, buf); } catch {}
          return sendGifBuffer(buf);
        }
      }

      return res.status(404).send('GIF unavailable');
    } catch {
      return res.status(500).send('Failed to fetch GIF');
    }
  }
}
