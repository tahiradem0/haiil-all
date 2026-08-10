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
                gifUrl: string;
                id: string;
                name: string;
                equipment: string;
                workoutExerciseId: string;
            }[];
        } & {
            gifUrl: string;
            id: string;
            name: string;
            sets: number;
            reps: string;
            weight: string;
            restSeconds: number;
            muscleGroup: string;
            description: string;
            equipment: string;
            emoji: string;
            workoutPlanId: string;
        })[];
    } & {
        id: string;
        user_id: string;
        name: string;
        duration: number;
        exerciseCount: number;
        calories: number;
        difficulty: string;
        muscleGroups: string[];
        date: Date;
    }>;
    getTodayWorkout(contact: string): Promise<{
        exercises: ({
            alternatives: {
                gifUrl: string;
                id: string;
                name: string;
                equipment: string;
                workoutExerciseId: string;
            }[];
        } & {
            gifUrl: string;
            id: string;
            name: string;
            sets: number;
            reps: string;
            weight: string;
            restSeconds: number;
            muscleGroup: string;
            description: string;
            equipment: string;
            emoji: string;
            workoutPlanId: string;
        })[];
    } & {
        id: string;
        user_id: string;
        name: string;
        duration: number;
        exerciseCount: number;
        calories: number;
        difficulty: string;
        muscleGroups: string[];
        date: Date;
    }>;
}
