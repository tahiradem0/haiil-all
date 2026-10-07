import { PrismaService } from '../../prisma.service';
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
    generateWorkout(contact: string): Promise<{
        exercises: ({
            alternatives: {
                id: string;
                name: string;
                gifUrl: string;
                equipment: string;
                workoutExerciseId: string;
            }[];
        } & {
            id: string;
            name: string;
            description: string;
            gifUrl: string;
            workoutPlanId: string;
            sets: number;
            reps: string;
            weight: string;
            restSeconds: number;
            muscleGroup: string;
            equipment: string;
            emoji: string;
        })[];
    } & {
        id: string;
        name: string;
        difficulty: string;
        user_id: string;
        date: Date;
        calories: number;
        duration: number;
        exerciseCount: number;
        muscleGroups: string[];
    }>;
    getTodayWorkout(contact: string): Promise<({
        exercises: ({
            alternatives: {
                id: string;
                name: string;
                gifUrl: string;
                equipment: string;
                workoutExerciseId: string;
            }[];
        } & {
            id: string;
            name: string;
            description: string;
            gifUrl: string;
            workoutPlanId: string;
            sets: number;
            reps: string;
            weight: string;
            restSeconds: number;
            muscleGroup: string;
            equipment: string;
            emoji: string;
        })[];
    } & {
        id: string;
        name: string;
        difficulty: string;
        user_id: string;
        date: Date;
        calories: number;
        duration: number;
        exerciseCount: number;
        muscleGroups: string[];
    }) | {
        exists: boolean;
    }>;
}
