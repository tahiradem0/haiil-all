import { AiCoreService } from './ai-core.service';
export declare class AiCoreController {
    private readonly aiCoreService;
    constructor(aiCoreService: AiCoreService);
    getDailyPlan(userId: string): Promise<{
        userId: string;
        date: string;
        workoutPlan: {
            workoutId: string;
            title: string;
            focus: string | null;
            exercises: {
                exerciseId: number;
                name: string;
                sets: number;
                reps: number;
                targetWeight: string;
                notes: string;
            }[];
        };
        mealPlan: {
            dailyTargets: {
                calories: number;
                protein_g: number;
                fat_g: number;
                carbs_g: number;
            };
            meals: {
                type: string;
                recipeName: string;
                macros: {
                    calories: number;
                    protein: number;
                    carbs: number;
                    fats: number;
                };
                ingredients: any[];
            }[];
        };
    }>;
}
