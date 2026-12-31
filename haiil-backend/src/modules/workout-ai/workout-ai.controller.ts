import { Controller, Post, Get, Query, Res, Body, Param, Req, Header } from '@nestjs/common';
import type { Response } from 'express';
import { WorkoutAiService } from './workout-ai.service';
import { ExerciseGifStorageService } from './exercise-gif-storage.service';
import {
  EXERCISE_GIF_IDS,
  EXERCISE_GIF_ALIASES,
  exerciseGifIdForName,
} from './exercise-gif-map';
import {
  EXERCISE_GIF_ENTRIES,
  EXERCISE_GIF_MANIFEST_GENERATED_AT,
  EXERCISE_GIF_MANIFEST_VERSION,
} from './exercise-gif-manifest.generated';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { assertOwnContact } from '../../common/utils/ownership.util';

const OWN_WORKOUT_MSG = 'You can only access your own workout plan.';

@Controller('workout-ai')
export class WorkoutAiController {
  constructor(
    private readonly workoutAiService: WorkoutAiService,
    private readonly gifStorage: ExerciseGifStorageService,
  ) {}

  @Roles('member', 'gym_admin', 'superadmin')
  @Post('generate')
  async generateWorkout(
    @Query('contact') contact: string,
    @Body('contact') bodyContact?: string,
    @Req() req?: any,
  ) {
    const resolvedContact = contact || bodyContact || req?.user?.contact || '';
    assertOwnContact(req?.user, resolvedContact, OWN_WORKOUT_MSG);
    return this.workoutAiService.generateWorkout(resolvedContact);
  }

  @Roles('member', 'gym_admin', 'superadmin')
  @Get('today')
  async getTodayWorkout(@Query('contact') contact: string, @Req() req?: any) {
    const resolvedContact = contact || req?.user?.contact || '';
    assertOwnContact(req?.user, resolvedContact, OWN_WORKOUT_MSG);
    return this.workoutAiService.getTodayWorkout(resolvedContact);
  }

  @Roles('member', 'gym_admin', 'superadmin')
  @Post('log')
  async logWorkout(@Body() body: any, @Req() req?: any) {
    const resolvedContact = body?.contact || req?.user?.contact || undefined;
    assertOwnContact(req?.user, resolvedContact, OWN_WORKOUT_MSG);
    const payload = {
      ...(body || {}),
      contact: resolvedContact,
    };
    return this.workoutAiService.logWorkout(payload);
  }

  @Roles('member', 'gym_admin', 'superadmin')
  @Get('history')
  async getWorkoutHistory(@Query('contact') contact: string, @Req() req?: any) {
    const resolvedContact = contact || req?.user?.contact || '';
    assertOwnContact(req?.user, resolvedContact, OWN_WORKOUT_MSG);
    return this.workoutAiService.getHistory(resolvedContact);
  }

  /**
   * Versioned manifest of bundled/known exercise GIFs + durable proxy URLs.
   * Clients fetch it to discover animations added after the app shipped.
   */
  @Public()
  @Get('gifs/manifest')
  @Header('Cache-Control', 'public, max-age=3600')
  getGifManifest() {
    const names: Record<string, string> = {};
    for (const [name, id] of Object.entries(EXERCISE_GIF_IDS)) {
      names[name] = id;
    }
    for (const alias of Object.keys(EXERCISE_GIF_ALIASES)) {
      const id = exerciseGifIdForName(alias);
      if (id && !names[alias]) names[alias] = id;
    }
    const entries: Record<string, { sha256: string; bytes: number; url: string }> = {};
    for (const [id, meta] of Object.entries(EXERCISE_GIF_ENTRIES)) {
      entries[id] = { ...meta, url: `/workout-ai/gif/${id}` };
    }
    return {
      version: EXERCISE_GIF_MANIFEST_VERSION,
      generatedAt: EXERCISE_GIF_MANIFEST_GENERATED_AT,
      names,
      aliases: EXERCISE_GIF_ALIASES,
      entries,
    };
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
      res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Access-Control-Allow-Origin', '*');
      return res.send(buf);
    };

    try {
      // 1. Durable storage first (Cloudinary / persistent directory).
      const durable = await this.gifStorage.getDurable(cleanId);
      if (durable) return sendGifBuffer(durable);

      // 2. Origin fill from RapidAPI only, then persist before serving.
      const origin = await this.gifStorage.fetchOrigin(cleanId);
      if (origin) {
        await this.gifStorage.storeDurable(cleanId, origin);
        return sendGifBuffer(origin);
      }

      return res.status(404).send('GIF unavailable');
    } catch {
      return res.status(500).send('Failed to fetch GIF');
    }
  }
}
