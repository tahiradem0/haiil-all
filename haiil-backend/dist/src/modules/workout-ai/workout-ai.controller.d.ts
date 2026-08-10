import { WorkoutAiService } from './workout-ai.service';
export declare class WorkoutAiController {
    private readonly workoutAiService;
    constructor(workoutAiService: WorkoutAiService);
    generateWorkout(contact: string): Promise<({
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
    }) | {
        statusCode: number;
        message: any;
        stack: any;
        details: string;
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
