export declare class LlmCoachService {
    private readonly logger;
    private ai;
    generateWorkout(userProfile: any, gymCapacity?: number): Promise<any>;
    private buildPrompt;
}
