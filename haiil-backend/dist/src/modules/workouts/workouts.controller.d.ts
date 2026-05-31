import { WorkoutsService } from './workouts.service';
export declare class WorkoutsController {
    private readonly workoutsService;
    constructor(workoutsService: WorkoutsService);
    getSuggestions(userId: string): {
        id: string;
        title: string;
        durationMinutes: number;
        difficulty: string;
        caloriesBurned: number;
        thumbnailUrl: string;
        description: string;
    }[];
}
