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
            sets: number;
            reps: string;
            weight: string;
            restSeconds: number;
            muscleGroup: string;
            description: string;
            equipment: string;
            emoji: string;
            gifUrl: string;
            workoutPlanId: string;
        })[];
    } & {
        id: string;
        name: string;
        duration: number;
        exerciseCount: number;
        calories: number;
        difficulty: string;
        muscleGroups: string[];
        date: Date;
        user_id: string;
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
            sets: number;
            reps: string;
            weight: string;
            restSeconds: number;
            muscleGroup: string;
            description: string;
            equipment: string;
            emoji: string;
            gifUrl: string;
            workoutPlanId: string;
        })[];
    } & {
        id: string;
        name: string;
        duration: number;
        exerciseCount: number;
        calories: number;
        difficulty: string;
        muscleGroups: string[];
        date: Date;
        user_id: string;
    }>;
    proxyImage(id: string, res: Response): Promise<void>;
}
