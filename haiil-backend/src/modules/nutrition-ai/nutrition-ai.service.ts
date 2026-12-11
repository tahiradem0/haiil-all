import { Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { CalculatorService } from './calculator.service';
import { FoodFilterService } from './food-filter.service';
import { MealGeneratorService } from './meal-generator.service';
import { NutritionCatalogService } from './nutrition-catalog.service';
import { DeepSeekNutritionService, DeepSeekPlan } from './deepseek-nutrition.service';

export interface GeneratePlanOptions {
  /** True when the user explicitly asked for a fresh plan (adds seed-based variety). */
  regenerate?: boolean;
  seed?: number;
}

export class NutritionAIService {
  private static readonly logger = new Logger(NutritionAIService.name);

  static invalidateFoodCache(): void {
    NutritionCatalogService.invalidateCache();
  }

  /**
   * Generates a 7-day meal plan for a specific user.
   * Hybrid pipeline:
   *   Stage 1 deterministic targets + filtering
   *   Stage 2 DeepSeek composition (optional, time-boxed)
   *   Stage 3 deterministic portion calibration + greedy fallback
   */
  static async generateWeeklyPlan(
    prisma: PrismaService,
    userId: string,
    options: GeneratePlanOptions = {},
  ): Promise<void> {
    NutritionAIService.logger.log(`Starting 7-day plan generation for user ${userId}`);
    const variationSeed = options.regenerate
      ? (options.seed ?? (Date.now() % 1_000_000_000))
      : 0;

    const userProfile = await prisma.user_profiles.findUnique({
      where: { user_id: userId },
    });
    if (!userProfile) throw new Error('User profile not found');

    const feedbackRows = await prisma.user_feedback.findMany({
      where: { user_id: userId, item_type: 'food' },
      select: { item_id: true, reaction: true },
    }).catch((error: any) => {
      NutritionAIService.logger.error(`Feedback lookup failed for ${userId}: ${error?.message || error}`);
      return [];
    });
    const likedIds = new Set<string>();
    const dislikedIds = new Set<string>();
    for (const feedback of feedbackRows) {
      if (feedback.reaction === 'like') likedIds.add(feedback.item_id);
      else if (feedback.reaction === 'dislike') dislikedIds.add(feedback.item_id);
    }

    const meta = await NutritionCatalogService.loadProfileMeta(prisma, userId);
    const enrichedProfile: any = {
      ...userProfile,
      _likedFoodIds: likedIds,
      _dislikedFoodIds: dislikedIds,
      ...meta, // daily_budget / restrictions / disliked_foods / food_preferences
      food_preferences: (meta as any).food_preferences ||
        (userProfile as any).food_preferences || {},
    };

    // --- Stage 1: exact targets ------------------------------------------------
    const bmr = CalculatorService.calculateBMR(
      userProfile.weight_kg || 70,
      userProfile.height_cm || 170,
      userProfile.age || 25,
      userProfile.sex || 'male',
    );
    const tdee = CalculatorService.calculateTDEE(bmr, userProfile.fitness_level || 5);
    const adjustedCalories = CalculatorService.adjustCaloriesForGoal(
      tdee, userProfile.goal || 'maintenance',
    );
    const dailyCalories = CalculatorService.calculateDailyMacros(
      adjustedCalories,
      userProfile.weight_kg || 70,
      userProfile.goal || 'maintenance',
      (meta.restrictions || (userProfile.restrictions as string[]) || []) as string[],
    );

    if (userProfile.weekly_feedback) {
      const feedback = userProfile.weekly_feedback as any;
      if (feedback.hungry === 'Yes' || feedback.portion === 'Too Small') {
        dailyCalories.calories += 200;
        dailyCalories.carbs += 30;
      }
      if (feedback.portion === 'Too Large') {
        dailyCalories.calories -= 150;
        dailyCalories.carbs -= 20;
      }
    }

    const mealsPerDay = userProfile.meals_today_override
      ? String(userProfile.meals_today_override)
      : String(userProfile.meals_per_day || '3');
    const mealSplits = CalculatorService.calculateMealSplits(
      adjustedCalories, dailyCalories, mealsPerDay,
    );

    const allFoods = await NutritionCatalogService.loadActiveFoods(prisma);
    NutritionAIService.logger.debug(`Catalog loaded: ${allFoods.length} active foods`);

    // Addis Ababa canonical dates (UTC+3).
    const addisNow = new Date(Date.now() + 3 * 3600 * 1000);
    const dateFor = (offset: number): Date => {
      const d = new Date(addisNow);
      d.setUTCDate(d.getUTCDate() + offset);
      return new Date(`${d.toISOString().split('T')[0]}T00:00:00.000Z`);
    };
    const dates = Array.from({ length: 7 }, (_, i) => dateFor(i));

    // Build the Stage-2 eligible shortlist per meal type (union across the week).
    const eligibleByMeal: Record<string, any[]> = {};
    for (const split of mealSplits) {
      const union = new Map<string, any>();
      for (const date of dates) {
        const eligible = FoodFilterService.filterEligibleFoods(
          allFoods, enrichedProfile, split.mealType, date,
        );
        for (const food of eligible) union.set(String(food.food_id), food);
      }
      eligibleByMeal[split.mealType] = FoodFilterService.scoreFoods(
        Array.from(union.values()), enrichedProfile, [], split.mealType,
      ).slice(0, 45);
    }

    const deepseek = new DeepSeekNutritionService();
    let aiPlan: DeepSeekPlan | null = null;
    if (DeepSeekNutritionService.isConfigured()) {
      aiPlan = await deepseek.composePlan({
        dayCount: 7,
        mealSplits,
        dailyTargets: dailyCalories,
        userProfile: enrichedProfile,
        recentFoodIds: [],
        eligibleByMeal,
        allFoods,
      });
    }

    // Replace any existing plan in the same 7-day range.
    const rangeStart = dates[0];
    const rangeEnd = new Date(dates[6]);
    rangeEnd.setUTCDate(rangeEnd.getUTCDate() + 1);
    await prisma.mealPlan.deleteMany({
      where: { userId, date: { gte: rangeStart, lt: rangeEnd } },
    });

    let recentFoodsTracker: string[] = [];
    let usedAiMeals = 0;
    let usedFallbackMeals = 0;

    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const targetDate = dates[dayOffset];
      const aiDay = aiPlan?.days.find((d) => d.dayIndex === dayOffset);

      let dailyTotalCals = 0;
      let dailyTotalPro = 0;
      let dailyTotalCarbs = 0;
      let dailyTotalFat = 0;
      const mealPlanItemsToCreate: any[] = [];
      const dailyUsedFoods: string[] = [];

      for (const split of mealSplits) {
        const dayCandidates = allFoods.filter((f) =>
          !dailyUsedFoods.includes(String(f.food_id)) ||
          String(f.name || '').toLowerCase().includes('injera'),
        );
        let eligibleFoods = FoodFilterService.filterEligibleFoods(
          dayCandidates, enrichedProfile, split.mealType, targetDate,
        );
        if (eligibleFoods.length === 0) {
          eligibleFoods = FoodFilterService.filterEligibleFoods(
            allFoods, enrichedProfile, split.mealType, targetDate,
          );
        }
        const scoredFoods = FoodFilterService.scoreFoods(
          eligibleFoods, enrichedProfile, recentFoodsTracker, split.mealType,
        );

        let mealItems: any[] = [];
        const aiMeal = aiDay?.meals.find((m) =>
          m.mealType.toLowerCase() === split.mealType.toLowerCase(),
        );
        if (aiMeal?.items?.length) {
          const allowed = new Set(scoredFoods.map((f) => String(f.food_id)));
          const selected = aiMeal.items.filter((item) => allowed.has(item.foodId));
          if (selected.length > 0) {
            mealItems = MealGeneratorService.calibrateItems(selected, split, allFoods);
            if (mealItems.length > 0) usedAiMeals++;
          }
        }
        if (mealItems.length === 0) {
          mealItems = MealGeneratorService.generateMeal(
            split, scoredFoods, enrichedProfile, allFoods, { variationSeed },
          );
          usedFallbackMeals++;
        }

        for (const item of mealItems) {
          dailyUsedFoods.push(String(item.foodId));
          recentFoodsTracker.push(String(item.foodId));
          mealPlanItemsToCreate.push({
            mealType: split.mealType,
            foodId: item.foodId,
            foodName: item.foodName,
            foodNameAm: item.foodNameAm || item.foodName,
            portionName: item.portionName,
            portionNameAm: item.portionNameAm || item.portionName,
            priceEtb: Number(item.priceEtb || 0),
            vehicleType: item.vehicleType || 'none',
            quantity: item.quantity,
            calories: item.calories,
            protein: item.protein,
            carbs: item.carbs,
            fat: item.fat,
            imageUrl: item.imageUrl,
          });
          dailyTotalCals += item.calories;
          dailyTotalPro += item.protein;
          dailyTotalCarbs += item.carbs;
          dailyTotalFat += item.fat;
        }
      }

      if (recentFoodsTracker.length > 20) {
        recentFoodsTracker = recentFoodsTracker.slice(recentFoodsTracker.length - 20);
      }

      await prisma.mealPlan.create({
        data: {
          userId,
          date: targetDate,
          totalCalories: dailyTotalCals,
          totalProtein: dailyTotalPro,
          totalCarbs: dailyTotalCarbs,
          totalFat: dailyTotalFat,
          items: { create: mealPlanItemsToCreate },
        },
      });
      NutritionAIService.logger.debug(`Generated day ${dayOffset + 1}/7 for user ${userId}`);
    }

    NutritionAIService.logger.log(
      `Plan complete for ${userId}: ${usedAiMeals} DeepSeek meals, ` +
      `${usedFallbackMeals} deterministic meals, ${variationSeed ? 'variation enabled' : 'stable mode'}.`,
    );
  }

  /** Submits user feedback (like/dislike/neutral) for a specific food. */
  static async submitFeedback(
    prisma: PrismaService,
    userId: string,
    foodId: string,
    action: 'like' | 'dislike' | 'neutral',
  ) {
    const food = await prisma.foods.findUnique({ where: { food_id: foodId } });
    if (!food) throw new Error('Food not found');

    let userProfile = await prisma.user_profiles.findUnique({ where: { user_id: userId } });
    if (!userProfile) {
      userProfile = await prisma.user_profiles.create({
        data: { user_id: userId, goal: 'muscle_gain' },
      });
    }

    if (action === 'neutral') {
      await prisma.user_feedback.deleteMany({
        where: { user_id: userId, item_type: 'food', item_id: foodId },
      });
    } else {
      await prisma.user_feedback.upsert({
        where: {
          user_id_item_type_item_id: { user_id: userId, item_type: 'food', item_id: foodId },
        },
        update: { reaction: action },
        create: { user_id: userId, item_type: 'food', item_id: foodId, reaction: action },
      });
    }

    const foodLower = String(food.name || '').toLowerCase().trim();
    let dislikedFoods = ((userProfile as any).disliked_foods || []).filter(Boolean);
    if (action === 'dislike') {
      if (!dislikedFoods.some((d: string) => String(d).toLowerCase().trim() === foodLower)) {
        dislikedFoods.push(food.name);
      }
    } else {
      dislikedFoods = dislikedFoods.filter((d: string) => String(d).toLowerCase().trim() !== foodLower);
    }
    await prisma.user_profiles.update({
      where: { user_id: userId },
      data: { disliked_foods: dislikedFoods } as any,
    });

    const likedRows = await prisma.user_feedback.findMany({
      where: { user_id: userId, item_type: 'food', reaction: 'like' },
      select: { item_id: true },
    });

    return {
      action,
      foodId,
      foodName: food.name,
      foodNameAm: (food as any).name_am || food.name,
      dislikedFoods,
      likedFoodIds: likedRows.map((row) => row.item_id),
    };
  }
}
