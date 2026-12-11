import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { NutritionAIService } from '../nutrition-ai/nutrition-ai.service';

@Injectable()
export class NutritionService {
  private readonly logger = new Logger(NutritionService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Previously returned two hard-coded meals. Now serves the real generated
   * plan for today, generating it on demand when it does not exist yet.
   */
  async getSuggestedMeals(userId: string) {
    const addisToday = new Date(Date.now() + 3 * 3600 * 1000).toISOString().split('T')[0];
    const start = new Date(`${addisToday}T00:00:00.000Z`);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);

    const findPlan = () => this.prisma.mealPlan.findFirst({
      where: { userId, date: { gte: start, lt: end } },
      include: { items: true },
      orderBy: { date: 'asc' },
    });

    let plan = await findPlan();
    if (!plan) {
      try {
        await NutritionAIService.generateWeeklyPlan(this.prisma, userId);
        plan = await findPlan();
      } catch (error: any) {
        this.logger.error(`Could not generate suggestions for ${userId}: ${error?.message || error}`);
      }
    }
    if (!plan) return [];

    return plan.items.map((item: any) => ({
      id: item.id,
      title: item.foodName,
      calories: Number(item.calories || 0),
      protein: Number(item.protein || 0),
      carbs: Number(item.carbs || 0),
      fat: Number(item.fat || 0),
      thumbnailUrl: item.imageUrl || '',
      description: [item.portionName, item.foodNameAm].filter(Boolean).join(' · '),
      mealType: item.mealType,
    }));
  }
}
