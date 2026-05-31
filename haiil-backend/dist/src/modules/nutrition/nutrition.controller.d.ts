import { NutritionService } from './nutrition.service';
export declare class NutritionController {
    private readonly nutritionService;
    constructor(nutritionService: NutritionService);
    getSuggestions(userId: string): {
        id: string;
        title: string;
        calories: number;
        protein: number;
        carbs: number;
        fat: number;
        thumbnailUrl: string;
        description: string;
    }[];
}
