import { PrismaService } from '../../prisma.service';
export declare class NutritionAIController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    generateWeeklyPlan(body: {
        userId?: string;
        phone?: string;
    }): Promise<{
        success: boolean;
        message: string;
    }>;
    getMealPlan(userId?: string, phone?: string, dateString?: string): Promise<{
        success: boolean;
        plan: null;
        message: string;
    } | {
        success: boolean;
        plan: {
            items: {
                id: string;
                imageUrl: string | null;
                mealType: string;
                foodId: string;
                foodName: string;
                portionName: string;
                quantity: number;
                calories: number;
                protein: number;
                carbs: number;
                fat: number;
                mealPlanId: string;
            }[];
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            userId: string;
            date: Date;
            totalCalories: number;
            totalProtein: number;
            totalCarbs: number;
            totalFat: number;
        };
        message?: undefined;
    }>;
    getFoodDetails(foodId: string): Promise<{
        success: boolean;
        food: any;
    }>;
    submitFeedback(body: {
        userId?: string;
        phone?: string;
        foodId: string;
        action: 'like' | 'dislike';
    }): Promise<{
        success: boolean;
        message: string;
    }>;
}
