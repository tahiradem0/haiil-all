import { PrismaService } from '../../prisma.service';
export declare class NutritionAIService {
    static generateWeeklyPlan(prisma: PrismaService, userId: string): Promise<void>;
    static submitFeedback(prisma: PrismaService, userId: string, foodId: string, action: 'like' | 'dislike'): Promise<void>;
}
