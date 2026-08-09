export declare class NutritionService {
    getSuggestedMeals(userId: string): {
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
