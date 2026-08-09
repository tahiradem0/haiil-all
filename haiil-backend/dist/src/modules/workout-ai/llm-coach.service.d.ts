export declare class LlmCoachService {
    private readonly logger;
    private ai;
    generateWorkout(context: {
        userProfile: any;
        todayMuscleGroups: string[];
        dayOfWeek: string;
        gymCapacity?: number;
        workoutHistory: any[];
    }): Promise<any>;
    private buildPrompt;
}
