// Database adapter for the pure meal composer.
//
// Loads only active, menu-classified foods plus their recipe dependency
// closure, then runs the existing recipe-nutrition engine once to produce real
// per-serving/per-100-g nutrition and cost ranges.

import { CalculatorService } from './calculator.service';
import { calculateCatalog } from './recipe-nutrition.engine';
import { loadNutritionCatalog } from './recipe-nutrition.repository';
import {
  composeMealSuggestions,
  type ComposeMealRequest,
  type ComposeMealResult,
  type ComposerCatalog,
  type MealPeriod,
  type MealProfileRules,
  type MealTarget,
} from './meal-composer.engine';

export interface DatabaseMealRequest {
  mealPeriod: MealPeriod;
  target: MealTarget;
  region?: string | null;
  mealBudgetEtb?: number | null;
  tier?: string | null;
  profile?: MealProfileRules;
  date?: Date | string | null;
  maxSuggestions?: number;
  maxAddons?: number;
  optimizePortions?: boolean;
  excludeMainIds?: string[];
  onlyMainIds?: string[];
  usageCounts?: Record<string, number> | null;
}

export interface UserMealRequest {
  mealPeriod: MealPeriod;
  target: MealTarget;
  region?: string | null;
  /** Optional explicit cap; overrides meal_budget_etb for this call. */
  mealBudgetEtb?: number | null;
  /** Budget share represented by this meal, used when splitting daily_budget_etb. */
  dailyBudgetShare?: number | null;
  date?: Date | string | null;
  maxSuggestions?: number;
  maxAddons?: number;
  optimizePortions?: boolean;
  excludeMainIds?: string[];
  onlyMainIds?: string[];
  usageCounts?: Record<string, number> | null;
}

function readStringArray(value: any): string[] {
  return Array.isArray(value) ? value.map(String).filter(Boolean) : [];
}

function positiveNumber(value: any): number | null {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

export async function loadComposerCatalog(
  prisma: any,
  regionInput?: string | null,
): Promise<{ catalog: ComposerCatalog; region: string }> {
  const region = regionInput ?? process.env.NUTRITION_PRICE_REGION ?? 'Addis Ababa';
  const catalogInput = await loadNutritionCatalog(prisma, region, { activeOnly: true });
  const calculation = calculateCatalog(catalogInput, { region });
  return {
    region,
    catalog: {
      foods: catalogInput.foods,
      calculation,
      region: calculation.region,
    },
  };
}

export async function composeMealsFromDatabase(
  prisma: any,
  input: DatabaseMealRequest,
): Promise<ComposeMealResult> {
  const { catalog } = await loadComposerCatalog(prisma, input.region);
  const request: ComposeMealRequest = {
    mealPeriod: input.mealPeriod,
    target: input.target,
    budget: {
      mealBudgetEtb: positiveNumber(input.mealBudgetEtb),
      tier: input.tier ?? null,
    },
    profile: input.profile,
    date: input.date,
    maxSuggestions: input.maxSuggestions,
    maxAddons: input.maxAddons,
    optimizePortions: input.optimizePortions,
    excludeMainIds: input.excludeMainIds,
    onlyMainIds: input.onlyMainIds,
    usageCounts: input.usageCounts,
  };
  return composeMealSuggestions(catalog, request);
}

export async function loadUserMealProfile(
  prisma: any,
  userId: string,
): Promise<{
  profile: MealProfileRules;
  mealBudgetEtb: number | null;
  dailyBudgetEtb: number | null;
}> {
  const rows = await (prisma as any).$queryRawUnsafe(
    `SELECT allergies, restrictions, disliked_foods, daily_budget,
            daily_budget_etb, meal_budget_etb, prep_limitations, food_preferences
       FROM user_profiles
      WHERE user_id = $1::uuid
      LIMIT 1`,
    userId,
  );
  const row = rows?.[0] ?? {};
  const preferences =
    row.food_preferences && typeof row.food_preferences === 'object'
      ? row.food_preferences
      : {};
  const feedback = await prisma.user_feedback
    .findMany({
      where: { user_id: userId, item_type: 'food' },
      select: { item_id: true, reaction: true },
    })
    .catch(() => []);
  const likedFoodIds = (feedback ?? [])
    .filter((item: any) => item.reaction === 'like')
    .map((item: any) => String(item.item_id));
  const dislikedFoodIds = (feedback ?? [])
    .filter((item: any) => item.reaction === 'dislike')
    .map((item: any) => String(item.item_id));

  return {
    profile: {
      allergies: readStringArray(row.allergies),
      restrictions: readStringArray(row.restrictions),
      disliked_foods: readStringArray(row.disliked_foods),
      dislikedFoodIds,
      avoidFoodIds: readStringArray(preferences.avoidFoodIds),
      preferredFoodIds: readStringArray(preferences.preferredFoodIds),
      likedFoodIds,
      dailyBudgetTier: row.daily_budget ?? null,
      prep_limitations: readStringArray(row.prep_limitations),
    },
    mealBudgetEtb: positiveNumber(row.meal_budget_etb),
    dailyBudgetEtb: positiveNumber(row.daily_budget_etb),
  };
}

export async function resolveUserMealTarget(
  prisma: any,
  userId: string,
  mealPeriod: MealPeriod,
): Promise<{ target: MealTarget; dailyBudgetShare: number }> {
  const profile = await prisma.user_profiles.findUnique({ where: { user_id: userId } });
  if (!profile) throw new Error('User profile not found');
  const restrictions = Array.isArray(profile.restrictions) ? profile.restrictions : [];
  const bmr = CalculatorService.calculateBMR(
    profile.weight_kg || 70,
    profile.height_cm || 170,
    profile.age || 25,
    profile.sex || 'male',
  );
  const tdee = CalculatorService.calculateTDEE(bmr, profile.fitness_level || 5);
  const adjusted = CalculatorService.adjustCaloriesForGoal(tdee, profile.goal || 'maintenance');
  const daily = CalculatorService.calculateDailyMacros(
    adjusted,
    profile.weight_kg || 70,
    profile.goal || 'maintenance',
    restrictions,
  );
  const shares: Record<MealPeriod, number> = {
    breakfast: 0.25,
    lunch: 0.35,
    dinner: 0.3,
    snack: 0.1,
  };
  const share = shares[mealPeriod];
  return {
    dailyBudgetShare: share,
    target: {
      calories: Math.round(daily.calories * share),
      protein: Math.round(daily.protein * share * 10) / 10,
      carbs: Math.round(daily.carbs * share * 10) / 10,
      fat: Math.round(daily.fat * share * 10) / 10,
    },
  };
}

export async function composeMealsForUser(
  prisma: any,
  userId: string,
  input: UserMealRequest,
): Promise<ComposeMealResult> {
  const context = await loadUserMealProfile(prisma, userId);
  const share =
    input.dailyBudgetShare !== undefined && input.dailyBudgetShare !== null
      ? Math.max(0, Math.min(1, Number(input.dailyBudgetShare)))
      : null;
  const fromDaily =
    context.dailyBudgetEtb !== null && share !== null && share > 0
      ? context.dailyBudgetEtb * share
      : null;
  const mealBudgetEtb =
    positiveNumber(input.mealBudgetEtb) ?? context.mealBudgetEtb ?? fromDaily;

  return composeMealsFromDatabase(prisma, {
    ...input,
    mealBudgetEtb,
    tier: context.profile.dailyBudgetTier,
    profile: context.profile,
  });
}
