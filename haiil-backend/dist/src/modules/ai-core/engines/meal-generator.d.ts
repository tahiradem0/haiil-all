import { PrismaService } from '../../../prisma.service';
export declare class MealGenerator {
    private prisma;
    constructor(prisma: PrismaService);
    generateDailyMeals(userId: string): Promise<{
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
    }>;
}
