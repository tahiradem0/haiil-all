import { Module } from '@nestjs/common';
import { WorkoutAiController } from './workout-ai.controller';
import { WorkoutAiService } from './workout-ai.service';
import { LlmCoachService } from './llm-coach.service';
import { ExerciseDbService } from './exercise-db.service';
import { ExerciseGifStorageService } from './exercise-gif-storage.service';

import { PrismaService } from '../../prisma.service';

@Module({
  controllers: [WorkoutAiController],
  providers: [WorkoutAiService, LlmCoachService, ExerciseDbService, ExerciseGifStorageService, PrismaService],
})
export class WorkoutAiModule {}
