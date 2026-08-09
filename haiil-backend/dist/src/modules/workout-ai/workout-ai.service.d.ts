import { PrismaService } from '../prisma/prisma.service';
import { LlmCoachService } from './llm-coach.service';
export declare class WorkoutAiService {
    private readonly prisma;
    private readonly llmCoach;
    private readonly logger;
    constructor(prisma: PrismaService, llmCoach: LlmCoachService);
    generateWorkout(contact: string): Promise<any>;
    getTodayWorkout(contact: string): Promise<any>;
}
