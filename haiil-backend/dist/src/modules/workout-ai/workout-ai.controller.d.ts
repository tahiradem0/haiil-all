import { WorkoutAiService } from './workout-ai.service';
export declare class WorkoutAiController {
    private readonly workoutAiService;
    constructor(workoutAiService: WorkoutAiService);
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
            sets: number;
            reps: string;
            weight: string;
            restSeconds: number;
            muscleGroup: string;
            equipment: string;
            emoji: string;
            workoutPlanId: string;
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
    getTodayWorkout(contact: string): Promise<{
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
            sets: number;
            reps: string;
            weight: string;
            restSeconds: number;
            muscleGroup: string;
            equipment: string;
            emoji: string;
            workoutPlanId: string;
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
}
