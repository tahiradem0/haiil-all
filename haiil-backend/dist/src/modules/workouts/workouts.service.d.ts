export declare class WorkoutsService {
    getSuggestedWorkouts(userId: string): {
        id: string;
        title: string;
        durationMinutes: number;
        difficulty: string;
        caloriesBurned: number;
        thumbnailUrl: string;
        description: string;
    }[];
}
