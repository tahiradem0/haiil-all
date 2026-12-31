import { Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { CalculatorService } from './calculator.service';
import { NutritionCatalogService } from './nutrition-catalog.service';
import {
  composeMealSuggestions,
  normalizeMealPeriod,
  weeklyUsageCapForFood,
  type ComposedMealItem,
  type ComposedMealSuggestion,
  type MealPeriod,
  type MealProfileRules,
  type MealTarget,
} from './meal-composer.engine';
import { loadComposerCatalog, loadUserMealProfile } from './meal-composer.service';

export interface GeneratePlanOptions {
  /** True when the user explicitly asked for a fresh plan (adds seed-based variety). */
  regenerate?: boolean;
  seed?: number | string;
  /** Optional YYYY-MM-DD first day of the 7-day range (defaults to Addis today). */
  startDate?: string | null;
}

const round = (value: number, digits = 2) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

function dailyBudgetVerdict(
  min: number | null,
  max: number | null,
  budget: number | null,
): { status: string | null; min: number | null; max: number | null } {
  if (!budget || budget <= 0) {
    return { status: 'not_evaluated', min, max };
  }
  if (min === null || max === null) {
    return { status: 'cost_unknown', min: null, max: null };
  }
  if (max <= budget + 1e-9) return { status: 'within', min, max };
  if (min > budget + 1e-9) return { status: 'over', min, max };
  return { status: 'at_risk', min, max };
}

function itemNutritionComplete(item: ComposedMealItem): boolean {
  const macrosComplete = Object.values(item.nutrients.macros).every(
    (value) => value !== null && value !== undefined,
  );
  const microsComplete = Object.values(item.nutrients.micros).every(
    (value) => value !== null && value !== undefined,
  );
  return macrosComplete && microsComplete;
}

function suggestionItemsToMealPlanItems(
  suggestion: ComposedMealSuggestion,
  mealType: string,
  foodsById: Map<string, any>,
): any[] {
  return suggestion.items.map((item) => {
    const food = foodsById.get(String(item.foodId));
    return {
      mealType,
      foodId: item.foodId,
      foodName: item.name,
      foodNameAm: item.nameAm || item.name,
      portionName: item.portionName,
      portionNameAm: item.portionName,
      priceEtb: item.cost.known ? round(item.cost.maxEtb ?? 0, 2) : null,
      vehicleType: food?.vehicle_type || 'none',
      quantity: item.servings,
      calories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
      fiber: item.fiber,
      imageUrl: item.imageUrl,
      itemRole: item.drinkable ? 'drink' : item.role,
      priceMinEtb: item.cost.known ? round(item.cost.minEtb ?? 0, 2) : null,
      priceMaxEtb: item.cost.known ? round(item.cost.maxEtb ?? 0, 2) : null,
      nutritionComplete: itemNutritionComplete(item),
    };
  });
}

export class NutritionAIService {
  private static readonly logger = new Logger(NutritionAIService.name);

  static invalidateFoodCache(): void {
    NutritionCatalogService.invalidateCache();
  }

  /**
   * Generates a 7-day plan from the database-backed meal composer.
   *
   * One authoritative pipeline:
   *   1. exact calorie/macro targets from the calculator
   *   2. active, classified DB foods + recipe engine calculation
   *   3. main-first composer (1 main + purposeful add-ons, portions/budget)
   *   4. repetition controls (no same main twice a day, weekly caps)
   *   5. canonical Addis dates written to MealPlan / MealPlanItem /
   *      MealPlanSuggestion (legacy fields preserved).
   */
  static async generateWeeklyPlan(
    prisma: PrismaService,
    userId: string,
    options: GeneratePlanOptions = {},
  ): Promise<void> {
    NutritionAIService.logger.log(`Starting 7-day database-backed plan generation for user ${userId}`);

    const userProfile = await prisma.user_profiles.findUnique({
      where: { user_id: userId },
    });
    if (!userProfile) throw new Error('User profile not found');

    const meta = await NutritionCatalogService.loadProfileMeta(prisma, userId);
    const composerProfile = await loadUserMealProfile(prisma, userId);

    // The calculator keeps using the persisted profile; composer rules use the
    // same profile plus verified feedback/preferences.
    const profileForRules: MealProfileRules = composerProfile.profile;
    const restrictions = (meta.restrictions ||
      (userProfile.restrictions as string[]) ||
      []) as string[];
    const dailyTier =
      userProfile.daily_budget ?? profileForRules.dailyBudgetTier ?? null;

    // --- Exact targets ---------------------------------------------------------
    const bmr = CalculatorService.calculateBMR(
      userProfile.weight_kg || 70,
      userProfile.height_cm || 170,
      userProfile.age || 25,
      userProfile.sex || 'male',
    );
    const tdee = CalculatorService.calculateTDEE(bmr, userProfile.fitness_level || 5);
    const adjustedCalories = CalculatorService.adjustCaloriesForGoal(
      tdee,
      userProfile.goal || 'maintenance',
    );
    const dailyCalories = CalculatorService.calculateDailyMacros(
      adjustedCalories,
      userProfile.weight_kg || 70,
      userProfile.goal || 'maintenance',
      restrictions,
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
      adjustedCalories,
      dailyCalories,
      mealsPerDay,
    );
    const splitCaloriesTotal = mealSplits.reduce(
      (sum, split) => sum + Number(split.calories || 0),
      0,
    );

    // Addis Ababa canonical dates (UTC+3).
    const addisNow = new Date(Date.now() + 3 * 3600 * 1000);
    const requestedStart =
      options.startDate && /^\d{4}-\d{2}-\d{2}/.test(String(options.startDate))
        ? String(options.startDate).slice(0, 10)
        : null;
    const anchor = requestedStart ? new Date(`${requestedStart}T00:00:00.000Z`) : addisNow;
    const dateFor = (offset: number): Date => {
      const d = new Date(anchor);
      d.setUTCDate(d.getUTCDate() + offset);
      return new Date(`${d.toISOString().split('T')[0]}T00:00:00.000Z`);
    };
    const dates = Array.from({ length: 7 }, (_, i) => dateFor(i));

    const { catalog, region } = await loadComposerCatalog(prisma, null);
    const foodsById = new Map(catalog.foods.map((food) => [String(food.id), food]));
    const dailyBudgetEtb = composerProfile.dailyBudgetEtb;
    const explicitMealBudget = composerProfile.mealBudgetEtb;

    const weeklyUsage = new Map<string, number>();
    const usageCapFor = (foodId: string): number =>
      weeklyUsageCapForFood(foodsById.get(String(foodId)) as any);

    const plannedDays: any[] = [];
    for (const date of dates) {
      const dateKey = date.toISOString().slice(0, 10);
      const usedToday = new Set<string>();
      const mealsData: any[] = [];
      let dayCalories: number | null = 0;
      let dayProtein: number | null = 0;
      let dayCarbs: number | null = 0;
      let dayFat: number | null = 0;
      let dayCostMin: number | null = 0;
      let dayCostMax: number | null = 0;
      let dayNutritionComplete = true;

      for (const split of mealSplits) {
        const mealType = String(split.mealType || 'lunch');
        const mealPeriod: MealPeriod = normalizeMealPeriod(mealType);
        const target: MealTarget = {
          calories: Number(split.calories || 0),
          protein: Number(split.protein || 0),
          carbs: Number(split.carbs || 0),
          fat: Number(split.fat || 0),
        };
        const share =
          splitCaloriesTotal > 0 ? Number(split.calories || 0) / splitCaloriesTotal : 1 / mealSplits.length;
        const mealBudget =
          explicitMealBudget ?? (dailyBudgetEtb !== null ? dailyBudgetEtb * share : null);

        const cappedIds = new Set<string>();
        for (const id of usedToday) cappedIds.add(id);
        for (const [id, count] of weeklyUsage) {
          if (count >= usageCapFor(id)) cappedIds.add(id);
        }

        const requestBase = {
          mealPeriod,
          target,
          budget: { mealBudgetEtb: mealBudget, tier: dailyTier },
          profile: profileForRules,
          date,
          maxSuggestions: 3,
          maxAddons: 2,
          optimizePortions: true,
          usageCounts: Object.fromEntries(weeklyUsage),
        } as const;

        let result = composeMealSuggestions(catalog, {
          ...requestBase,
          excludeMainIds: [...cappedIds],
        });
        if (result.suggestions.length === 0) {
          // Every main hit the repetition cap: allow reuse rather than leaving
          // a meal empty, but still never repeat within the same day.
          result = composeMealSuggestions(catalog, {
            ...requestBase,
            excludeMainIds: [...usedToday],
          });
        }
        if (result.suggestions.length === 0) {
          result = composeMealSuggestions(catalog, {
            ...requestBase,
            excludeMainIds: [],
          });
        }
        if (result.suggestions.length === 0) {
          throw new Error(
            `No database-verified menu items could compose ${mealType} on ${dateKey} for user ${userId}. ` +
              'Verify active mains/recipes in the catalog before generating a plan.',
          );
        }

        // Rotation: choose the least-used main among the top suggestions, then
        // prefer higher-ranked (lower score) items within that usage count.
        let chosenIndex = 0;
        let bestUsage = Number.POSITIVE_INFINITY;
        result.suggestions.forEach((suggestion, index) => {
          const usage = weeklyUsage.get(String(suggestion.main.foodId)) || 0;
          if (usage < bestUsage) {
            bestUsage = usage;
            chosenIndex = index;
          }
        });
        const selected = result.suggestions[chosenIndex];
        // Track mains and add-ons so later days can gently rotate add-ons as
        // well as enforce the weekly cap on mains.
        for (const item of selected.items) {
          const itemId = String(item.foodId);
          weeklyUsage.set(itemId, (weeklyUsage.get(itemId) || 0) + 1);
        }
        usedToday.add(String(selected.main.foodId));

        const items = suggestionItemsToMealPlanItems(selected, mealType, foodsById);
        const suggestionRows = result.suggestions.map((suggestion, index) => ({
          mealType,
          rank: index + 1,
          selected: index === chosenIndex,
          suggestionKey: suggestion.id.slice(0, 120),
          payload: suggestion as any,
          estimatedCostMinEtb: suggestion.cost.known
            ? round(suggestion.cost.minEtb ?? 0, 2)
            : null,
          estimatedCostMaxEtb: suggestion.cost.known
            ? round(suggestion.cost.maxEtb ?? 0, 2)
            : null,
          budgetStatus: suggestion.budget.status,
          nutritionStatus: suggestion.nutritionalSuitability.status,
        }));

        mealsData.push({
          mealType,
          items,
          suggestions: suggestionRows,
          selected,
        });

        dayCalories =
          dayCalories === null || selected.nutrition.calories === null
            ? null
            : dayCalories + selected.nutrition.calories;
        dayProtein =
          dayProtein === null || selected.nutrition.protein === null
            ? null
            : dayProtein + selected.nutrition.protein;
        dayCarbs =
          dayCarbs === null || selected.nutrition.carbs === null
            ? null
            : dayCarbs + selected.nutrition.carbs;
        dayFat =
          dayFat === null || selected.nutrition.fat === null
            ? null
            : dayFat + selected.nutrition.fat;
        if (!selected.nutrition.complete) dayNutritionComplete = false;
        if (selected.cost.known && selected.cost.minEtb !== null && selected.cost.maxEtb !== null) {
          if (dayCostMin !== null) dayCostMin += selected.cost.minEtb;
          if (dayCostMax !== null) dayCostMax += selected.cost.maxEtb;
        } else {
          dayCostMin = null;
          dayCostMax = null;
        }
      }

      const verdict = dailyBudgetVerdict(
        dayCostMin === null ? null : round(dayCostMin, 2),
        dayCostMax === null ? null : round(dayCostMax, 2),
        dailyBudgetEtb,
      );

      plannedDays.push({
        date,
        totalCalories: dayCalories === null ? null : Math.round(dayCalories),
        totalProtein: dayProtein === null ? null : round(dayProtein, 1),
        totalCarbs: dayCarbs === null ? null : round(dayCarbs, 1),
        totalFat: dayFat === null ? null : round(dayFat, 1),
        estimatedCostMinEtb: verdict.min,
        estimatedCostMaxEtb: verdict.max,
        budgetEtb: dailyBudgetEtb,
        budgetStatus: verdict.status,
        nutritionCompleteness: dayNutritionComplete ? 'complete' : 'partial',
        items: mealsData.flatMap((meal) => meal.items),
        suggestions: mealsData.flatMap((meal) => meal.suggestions),
      });
    }

    // Replace the range only after a complete plan has been built.
    const rangeStart = dates[0];
    const rangeEnd = new Date(dates[6]);
    rangeEnd.setUTCDate(rangeEnd.getUTCDate() + 1);
    await prisma.mealPlan.deleteMany({
      where: { userId, date: { gte: rangeStart, lt: rangeEnd } },
    });

    for (const day of plannedDays) {
      await prisma.mealPlan.create({
        data: {
          userId,
          date: day.date,
          totalCalories: day.totalCalories,
          totalProtein: day.totalProtein,
          totalCarbs: day.totalCarbs,
          totalFat: day.totalFat,
          estimatedCostMinEtb: day.estimatedCostMinEtb,
          estimatedCostMaxEtb: day.estimatedCostMaxEtb,
          budgetEtb: day.budgetEtb,
          budgetStatus: day.budgetStatus,
          nutritionCompleteness: day.nutritionCompleteness,
          items: { create: day.items },
          suggestions: { create: day.suggestions },
        },
      });
    }

    NutritionAIService.logger.log(
      `Database-backed plan complete for ${userId}: 7 days, region=${region}, ` +
        `budget=${dailyBudgetEtb ?? 'tier:' + (dailyTier ?? 'none')}.`,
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
