import { Module } from '@nestjs/common';
import { WorkoutAiController } from './workout-ai.controller';
import { WorkoutAiService } from './workout-ai.service';
import { LlmCoachService } from './llm-coach.service';

@Module({
  controllers: [WorkoutAiController],
  providers: [WorkoutAiService, LlmCoachService],
})
export class WorkoutAiModule {}
