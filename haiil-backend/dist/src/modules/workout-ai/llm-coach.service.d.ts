export declare class LlmCoachService {
    private readonly logger;
    private ai;
    generateWorkout(context: {
        userProfile: any;
        todayMuscleGroups: string[];
        dayOfWeek: string;
        gymCapacity?: number;
        workoutHistory: any[];
        availableExercises: any[];
        alternativesMap: Record<string, {
            name: string;
            equipment: string;
        }[]>;
        validCategories: string[];
    }): Promise<any>;
    private buildPrompt;
}
