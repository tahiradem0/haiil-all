import { PrismaService } from '../prisma/prisma.service';
import { LlmCoachService } from './llm-coach.service';
import { ExerciseDbService } from './exercise-db.service';
export declare class WorkoutAiService {
    private readonly prisma;
    private readonly llmCoach;
    private readonly exerciseDb;
    private readonly logger;
    constructor(prisma: PrismaService, llmCoach: LlmCoachService, exerciseDb: ExerciseDbService);
    private getTodayMuscleGroups;
    private getWorkoutHistory;
    generateWorkout(contact: string): Promise<any>;
    getTodayWorkout(contact: string): Promise<any>;
}
