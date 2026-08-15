import type { Response } from 'express';
import { WorkoutAiService } from './workout-ai.service';
export declare class WorkoutAiController {
    private readonly workoutAiService;
    constructor(workoutAiService: WorkoutAiService);
    generateWorkout(contact: string): Promise<({
        exercises: ({
            alternatives: {
                id: string;
                name: string;
                equipment: string;
                gifUrl: string;
                workoutExerciseId: string;
            }[];
        } & {
            id: string;
            name: string;
            description: string;
            workoutPlanId: string;
            sets: number;
            reps: string;
            weight: string;
            restSeconds: number;
            muscleGroup: string;
            equipment: string;
            emoji: string;
            gifUrl: string;
        })[];
    } & {
        id: string;
        name: string;
        user_id: string;
        date: Date;
        calories: number;
        duration: number;
        exerciseCount: number;
        difficulty: string;
        muscleGroups: string[];
    }) | {
        statusCode: number;
        message: any;
        stack: any;
        details: string;
    }>;
    getTodayWorkout(contact: string): Promise<{
        exercises: ({
            alternatives: {
                id: string;
                name: string;
                equipment: string;
                gifUrl: string;
                workoutExerciseId: string;
            }[];
        } & {
            id: string;
            name: string;
            description: string;
            workoutPlanId: string;
            sets: number;
            reps: string;
            weight: string;
            restSeconds: number;
            muscleGroup: string;
            equipment: string;
            emoji: string;
            gifUrl: string;
        })[];
    } & {
        id: string;
        name: string;
        user_id: string;
        date: Date;
        calories: number;
        duration: number;
        exerciseCount: number;
        difficulty: string;
        muscleGroups: string[];
    }>;
    proxyImage(id: string, res: Response): Promise<void>;
}
