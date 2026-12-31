// Local HAIIL Nutrition Lab website.
//
// Browse 30 demo users, inspect each user's 7-day meal plan, and open every
// recommended food to see its full catalog detail, price and image state.
//
// Run from haiil-backend:
//   npm run nutrition:site
// Then open http://localhost:4310
import 'dotenv/config';
import * as http from 'node:http';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { URL } from 'node:url';
import { PrismaService } from '../src/prisma.service';
import { loadComposerCatalog } from '../src/modules/nutrition-ai/meal-composer.service';
import {
  MACRO_KEYS,
  MICRO_KEYS,
  type CalculatedFood,
  type FoodDefinition,
  type NutrientValues,
} from '../src/modules/nutrition-ai/recipe-nutrition.engine';
import { buildMealPlate, type MealPlate } from '../src/modules/nutrition-ai/meal-plate';

const PORT = Number(process.env.SITE_PORT || 4310);
const HOST = process.env.HOST || '127.0.0.1';
const DEFAULT_REGION = process.env.NUTRITION_PRICE_REGION || 'Addis Ababa';
const PUBLIC_DIR = path.join(__dirname, 'public');
const FOOD_IMAGE_DIR = path.join(PUBLIC_DIR, 'food-images');
const PLATE_IMAGE_DIR = path.join(PUBLIC_DIR, 'plate-images');
const LOCAL_IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'svg'];
const DEMO_EMAIL_STARTS_WITH = 'demo';
const DEMO_EMAIL_ENDS_WITH = '@haiil.test';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

const prisma = new PrismaService();

type CatalogBundle = {
  region: string;
  foods: FoodDefinition[];
  byId: Map<string, FoodDefinition>;
  calculation: Awaited<ReturnType<typeof loadComposerCatalog>>['catalog']['calculation'];
};

let catalogCache: { at: number; bundle: CatalogBundle } | null = null;
const CATALOG_TTL_MS = 20_000;

async function getCatalog(force = false): Promise<CatalogBundle> {
  if (!force && catalogCache && Date.now() - catalogCache.at < CATALOG_TTL_MS) {
    return catalogCache.bundle;
  }
  const { catalog, region } = await loadComposerCatalog(prisma, null);
  const bundle: CatalogBundle = {
    region: catalog.region || region || DEFAULT_REGION,
    foods: catalog.foods,
    byId: new Map(catalog.foods.map((food) => [String(food.id), food])),
    calculation: catalog.calculation,
  };
  catalogCache = { at: Date.now(), bundle };
  return bundle;
}

/** MealPlan dates are stored at Addis Ababa midnight (21:00Z the day before). */
function addisDateKey(value: unknown): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.getTime() + 3 * 3600 * 1000).toISOString().slice(0, 10);
}

function slugify(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function hasLocalImageFile(foodId: string, foodName?: string | null): string | null {
  const bases = [String(foodId)];
  const slug = slugify(foodName);
  if (slug) bases.push(slug);
  for (const base of bases) {
    for (const ext of LOCAL_IMAGE_EXTS) {
      const filename = `${base}.${ext}`;
      if (fs.existsSync(path.join(FOOD_IMAGE_DIR, filename))) {
        return filename;
      }
    }
  }
  return null;
}

function resolveFoodImage(
  foodId: string,
  foodName?: string | null,
  storedImageUrl?: string | null,
): { url: string | null; source: 'local' | 'url' | null; localFilename: string | null } {
  const localFilename = hasLocalImageFile(foodId, foodName);
  if (localFilename) {
    return { url: `/food-images/${localFilename}`, source: 'local', localFilename };
  }
  if (storedImageUrl && String(storedImageUrl).trim()) {
    return { url: String(storedImageUrl).trim(), source: 'url', localFilename: null };
  }
  return { url: null, source: null, localFilename: null };
}

function findLocalImage(dir: string, key: string): string | null {
  for (const ext of LOCAL_IMAGE_EXTS) {
    const filename = `${key}.${ext}`;
    if (fs.existsSync(path.join(dir, filename))) return filename;
  }
  return null;
}

function resolvePlateImage(plateKey: string): { url: string | null; source: 'local' | null; localFilename: string | null } {
  const filename = findLocalImage(PLATE_IMAGE_DIR, plateKey);
  if (filename) {
    return { url: `/plate-images/${filename}`, source: 'local', localFilename: filename };
  }
  return { url: null, source: null, localFilename: null };
}

function buildPlateForItems(
  items: Array<{
    foodId: string;
    foodName: string;
    foodNameAm?: string | null;
    portionName?: string | null;
    quantity?: number | null;
    itemRole?: string | null;
    menuRole?: string | null;
  }>,
  mealType: string,
): MealPlate & { imageSource: 'local' | null; localFilename: string | null } {
  const plate = buildMealPlate(
    items.map((item) => ({
      foodId: String(item.foodId),
      name: item.foodName || 'Food',
      nameAm: item.foodNameAm || null,
      role:
        item.itemRole === 'drink' || item.menuRole === 'drinkable'
          ? 'drink'
          : item.menuRole === 'main_prepared' || item.itemRole === 'main'
            ? 'main'
            : item.menuRole === 'simple_addon' || item.itemRole === 'addon'
              ? 'addon'
              : item.itemRole || null,
      drinkable: item.itemRole === 'drink' || item.menuRole === 'drinkable',
      portionName: item.portionName || null,
      servings: Number(item.quantity) || 1,
    })),
    { mealPeriod: mealType },
  );
  const image = resolvePlateImage(plate.key);
  return {
    ...plate,
    imageUrl: image.url,
    imageSource: image.source,
    localFilename: image.localFilename,
  };
}

function round(value: number | null | undefined, digits = 2): number | null {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return null;
  const factor = 10 ** digits;
  return Math.round(Number(value) * factor) / factor;
}

function defaultPortion(food: FoodDefinition): {
  portion_name: string;
  grams_equivalent: number;
  portion_type?: string;
} | null {
  const portions = food.portions ?? [];
  if (!portions.length) return null;
  return (
    portions.find((portion) => portion.is_default && portion.portion_type === 'edible') ||
    portions.find((portion) => portion.portion_type === 'edible') ||
    portions.find((portion) => portion.is_default) ||
    portions[0]
  );
}

function scaleNutrients(values: NutrientValues | null | undefined, factor: number): NutrientValues {
  const macros: any = {};
  const micros: any = {};
  for (const key of MACRO_KEYS) {
    const value = values?.macros?.[key];
    macros[key] = value === null || value === undefined ? null : round(Number(value) * factor, 2);
  }
  for (const key of MICRO_KEYS) {
    const value = values?.micros?.[key];
    micros[key] = value === null || value === undefined ? null : round(Number(value) * factor, 2);
  }
  return { macros, micros };
}

function normalizeRegion(value: unknown): string {
  return String(value ?? '').trim().toLowerCase();
}

function directPortionPrice(
  food: FoodDefinition,
  grams: number,
  region: string,
): {
  min: number | null;
  max: number | null;
  rangeKind: 'range' | 'single_point' | 'unknown';
  source: string | null;
  lastUpdated: string | null;
} {
  const prices = food.prices ?? [];
  const match =
    prices.find((price) => normalizeRegion(price.region) === normalizeRegion(region)) ||
    prices[0] ||
    null;
  if (!match || match.avg_price_per_kg === null || match.avg_price_per_kg === undefined) {
    return { min: null, max: null, rangeKind: 'unknown', source: null, lastUpdated: null };
  }
  const avg = Number(match.avg_price_per_kg);
  const minPerKg =
    match.min_price_per_kg === null || match.min_price_per_kg === undefined
      ? avg
      : Number(match.min_price_per_kg);
  const maxPerKg =
    match.max_price_per_kg === null || match.max_price_per_kg === undefined
      ? avg
      : Number(match.max_price_per_kg);
  const min = round((Math.min(minPerKg, maxPerKg) * grams) / 1000, 2);
  const max = round((Math.max(minPerKg, maxPerKg) * grams) / 1000, 2);
  return {
    min,
    max,
    rangeKind: min !== max ? 'range' : 'single_point',
    source: match.source ?? null,
    lastUpdated: match.last_updated ?? null,
  };
}

type FoodComputation = {
  servingGrams: number;
  servingLabel: string;
  perServing: NutrientValues;
  per100g: NutrientValues;
  cost: {
    min: number | null;
    max: number | null;
    known: boolean;
    rangeKind: 'range' | 'single_point' | 'unknown';
    region: string;
    source: string;
    priceSource: string | null;
  };
  nutritionSource: 'recipe' | 'per_100g' | 'none';
};

function computeFoodSummary(food: FoodDefinition, calc: CalculatedFood | undefined, region: string): FoodComputation {
  const generating: FoodComputation = {
    servingGrams: 100,
    servingLabel: '100 g',
    perServing: scaleNutrients(calc?.per_100g, 1),
    per100g: scaleNutrients(calc?.per_100g, 1),
    cost: {
      min: null,
      max: null,
      known: false,
      rangeKind: 'unknown',
      region,
      source: 'No recipe or ingredient price available',
      priceSource: null,
    },
    nutritionSource: calc?.per_100g ? 'per_100g' : 'none',
  };
  if (!calc) return generating;

  if (calc.recipe) {
    const recipe = calc.recipe;
    const price = recipe.price;
    const min = price ? round(price.min_per_serving_etb, 2) : null;
    const max = price ? round(price.max_per_serving_etb, 2) : null;
    const known = min !== null && max !== null;
    return {
      servingGrams: round(recipe.serving_grams, 1) ?? 100,
      servingLabel: `1 serving (${Math.round(recipe.serving_grams)} g cooked)`,
      perServing: scaleNutrients(recipe.per_serving, 1),
      per100g: scaleNutrients(calc.per_100g, 1),
      cost: {
        min,
        max,
        known,
        rangeKind: !known ? 'unknown' : min !== max ? 'range' : 'single_point',
        region: price?.region || region,
        source: known ? 'Recipe ingredient cost (calculated from catalog prices)' : 'Recipe cost unavailable',
        priceSource: known ? 'recipe_ingredients' : null,
      },
      nutritionSource: 'recipe',
    };
  }

  const portion = defaultPortion(food);
  const grams = round(portion?.grams_equivalent ?? 100, 1) ?? 100;
  const price = directPortionPrice(food, grams, region);
  const known = price.min !== null && price.max !== null;
  return {
    servingGrams: grams,
    servingLabel: portion?.portion_name || `${Math.round(grams)} g`,
    perServing: scaleNutrients(calc.per_100g, grams / 100),
    per100g: scaleNutrients(calc.per_100g, 1),
    cost: {
      min: price.min,
      max: price.max,
      known,
      rangeKind: known ? price.rangeKind : 'unknown',
      region,
      source: known ? 'Catalog price per kg at selected portion' : 'No price recorded for default portion',
      priceSource: price.source,
    },
    nutritionSource: 'per_100g',
  };
}

function safeNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function mealOrder(mealType: string): number {
  const key = String(mealType || '').toLowerCase();
  const map: Record<string, number> = {
    breakfast: 0,
    snack: 1,
    snack_1: 1,
    lunch: 2,
    snack_2: 3,
    dinner: 4,
    supper: 5,
  };
  return map[key] ?? 9;
}

function mealLabel(mealType: string): string {
  const key = String(mealType || '').toLowerCase();
  const labels: Record<string, string> = {
    breakfast: 'Breakfast',
    lunch: 'Lunch',
    dinner: 'Dinner',
    snack: 'Snack',
    snack_1: 'Snack 1',
    snack_2: 'Snack 2',
    supper: 'Supper',
  };
  return labels[key] || key.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function demoUserWhere() {
  return {
    email: {
      startsWith: DEMO_EMAIL_STARTS_WITH,
      endsWith: DEMO_EMAIL_ENDS_WITH,
    },
  };
}

function publicUserProfile(user: any, profile: any) {
  return {
    id: String(user.user_id),
    name: user.name,
    email: user.email,
    age: profile?.age ?? null,
    sex: profile?.sex ?? null,
    heightCm: profile?.height_cm ?? null,
    weightKg: profile?.weight_kg ?? null,
    goal: profile?.goal ?? null,
    fitnessLevel: profile?.fitness_level ?? null,
    trainingDays: profile?.training_days ?? null,
    mealsPerDay: profile?.meals_per_day ?? null,
    foodCulture: profile?.food_culture ?? null,
    dailyBudgetTier: profile?.daily_budget ?? null,
    dailyBudgetEtb: profile?.daily_budget_etb ?? null,
    mealBudgetEtb: profile?.meal_budget_etb ?? null,
    restrictions: Array.isArray(profile?.restrictions) ? profile.restrictions : [],
    allergies: Array.isArray(profile?.allergies) ? profile.allergies : [],
    dislikedFoods: Array.isArray(profile?.disliked_foods) ? profile.disliked_foods : [],
    prepLimitations: Array.isArray(profile?.prep_limitations) ? profile.prep_limitations : [],
    avatarColor: profile?.avatar_color || '#2f6b4f',
  };
}

function planSummary(plans: any[], catalog: CatalogBundle) {
  if (!plans.length) {
    return {
      days: 0,
      firstDate: null,
      lastDate: null,
      avgCalories: null,
      avgProtein: null,
      avgCostMin: null,
      avgCostMax: null,
      distinctMains: 0,
      distinctAddons: 0,
      budgetStatusCounts: {} as Record<string, number>,
      nutritionCompleteness: {} as Record<string, number>,
    };
  }
  const mainIds = new Set<string>();
  const addonIds = new Set<string>();
  const budgetStatusCounts: Record<string, number> = {};
  const nutritionCompleteness: Record<string, number> = {};
  let calories = 0;
  let caloriesCount = 0;
  let protein = 0;
  let proteinCount = 0;
  let costMin = 0;
  let costMinCount = 0;
  let costMax = 0;
  let costMaxCount = 0;

  for (const plan of plans) {
    const status = plan.budgetStatus || 'not_evaluated';
    budgetStatusCounts[status] = (budgetStatusCounts[status] || 0) + 1;
    const completeness = plan.nutritionCompleteness || 'unknown';
    nutritionCompleteness[completeness] = (nutritionCompleteness[completeness] || 0) + 1;
    if (safeNumber(plan.totalCalories) !== null) {
      calories += Number(plan.totalCalories);
      caloriesCount += 1;
    }
    if (safeNumber(plan.totalProtein) !== null) {
      protein += Number(plan.totalProtein);
      proteinCount += 1;
    }
    if (safeNumber(plan.estimatedCostMinEtb) !== null) {
      costMin += Number(plan.estimatedCostMinEtb);
      costMinCount += 1;
    }
    if (safeNumber(plan.estimatedCostMaxEtb) !== null) {
      costMax += Number(plan.estimatedCostMaxEtb);
      costMaxCount += 1;
    }
    for (const item of plan.items ?? []) {
      const food = catalog.byId.get(String(item.foodId));
      const role = String(item.itemRole || food?.menu_role || '');
      if (role === 'main' || role === 'main_prepared') mainIds.add(String(item.foodId));
      if (role === 'addon' || role === 'simple_addon') addonIds.add(String(item.foodId));
    }
  }
  return {
    days: plans.length,
    firstDate: plans[0]?.date ? addisDateKey(plans[0].date) : null,
    lastDate: plans[plans.length - 1]?.date
      ? addisDateKey(plans[plans.length - 1].date)
      : null,
    avgCalories: caloriesCount ? Math.round(calories / caloriesCount) : null,
    avgProtein: proteinCount ? round(protein / proteinCount, 1) : null,
    avgCostMin: costMinCount ? round(costMin / costMinCount, 2) : null,
    avgCostMax: costMaxCount ? round(costMax / costMaxCount, 2) : null,
    distinctMains: mainIds.size,
    distinctAddons: addonIds.size,
    budgetStatusCounts,
    nutritionCompleteness,
  };
}

async function listDemoUsers() {
  const [users, catalog] = await Promise.all([
    prisma.app_users.findMany({
      where: demoUserWhere(),
      include: { user_profiles: true },
      orderBy: { email: 'asc' },
    }),
    getCatalog(),
  ]);
  const userIds = users.map((user) => user.user_id);
  const plans = userIds.length
    ? await prisma.mealPlan.findMany({
        where: { userId: { in: userIds } },
        orderBy: { date: 'asc' },
        include: { items: true },
      })
    : [];
  const plansByUser = new Map<string, any[]>();
  for (const plan of plans) {
    const list = plansByUser.get(plan.userId) ?? [];
    list.push(plan);
    plansByUser.set(plan.userId, list);
  }

  return users.map((user) => {
    const profile = publicUserProfile(user, user.user_profiles);
    const allPlans = plansByUser.get(user.user_id) ?? [];
    const latest = allPlans.slice(-7);
    const summary = planSummary(latest, catalog);
    return {
      ...profile,
      initials: String(user.name || '?')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || '')
        .join(''),
      plan: summary,
    };
  });
}

async function getDemoUserDetail(userId: string) {
  const [user, catalog] = await Promise.all([
    prisma.app_users.findFirst({
      where: { user_id: userId, ...demoUserWhere() },
      include: { user_profiles: true },
    }),
    getCatalog(),
  ]);
  if (!user) return null;

  const plansRaw = await prisma.mealPlan.findMany({
    where: { userId },
    orderBy: { date: 'asc' },
    include: {
      items: true,
      suggestions: { where: { selected: true } },
    },
  });
  const plans = plansRaw.slice(-7);
  const profile = publicUserProfile(user, user.user_profiles);
  const summary = planSummary(plans, catalog);

  const days = plans.map((plan) => {
    const suggestionsByMeal = new Map<string, any>();
    for (const suggestion of plan.suggestions ?? []) {
      suggestionsByMeal.set(String(suggestion.mealType), suggestion);
    }

    const itemsByMeal = new Map<string, any[]>();
    for (const item of plan.items ?? []) {
      const list = itemsByMeal.get(String(item.mealType)) ?? [];
      list.push(item);
      itemsByMeal.set(String(item.mealType), list);
    }

    const meals = [...itemsByMeal.entries()]
      .sort(([a], [b]) => mealOrder(a) - mealOrder(b) || a.localeCompare(b))
      .map(([mealType, rawItems]) => {
        const suggestion = suggestionsByMeal.get(mealType) || null;
        const payload = suggestion?.payload && typeof suggestion.payload === 'object' ? suggestion.payload : {};
        const enrichedItems = rawItems.map((item) => {
          const food = catalog.byId.get(String(item.foodId));
          const calc = catalog.calculation.items[String(item.foodId)];
          const summaryForFood = food ? computeFoodSummary(food, calc, catalog.region) : null;
          const image = resolveFoodImage(
            String(item.foodId),
            item.foodName || food?.name,
            item.imageUrl || food?.image_url || null,
          );
          const priceMin = safeNumber(item.priceMinEtb) ?? safeNumber(item.priceEtb);
          const priceMax = safeNumber(item.priceMaxEtb) ?? safeNumber(item.priceEtb);
          return {
            id: item.id,
            foodId: String(item.foodId),
            foodName: item.foodName || food?.name || 'Food',
            foodNameAm: item.foodNameAm || food?.name_am || null,
            portionName: item.portionName,
            portionNameAm: item.portionNameAm || null,
            quantity: safeNumber(item.quantity) ?? 1,
            itemRole: item.itemRole || (food?.menu_role === 'main_prepared' ? 'main' : 'addon'),
            vehicleType: item.vehicleType || null,
            imageUrl: image.url,
            imageSource: image.source,
            priceMinEtb: priceMin,
            priceMaxEtb: priceMax,
            calories: round(item.calories, 1),
            protein: round(item.protein, 1),
            carbs: round(item.carbs, 1),
            fat: round(item.fat, 1),
            fiber: round(item.fiber, 1),
            nutritionComplete: Boolean(item.nutritionComplete),
            menuRole: food?.menu_role ?? null,
            servingGrams: summaryForFood?.servingGrams ?? null,
            servingLabel: summaryForFood?.servingLabel ?? null,
          };
        });

        let totalCostMin: number | null = 0;
        let totalCostMax: number | null = 0;
        for (const item of enrichedItems) {
          if (item.priceMinEtb === null || item.priceMaxEtb === null) {
            totalCostMin = null;
            totalCostMax = null;
            break;
          }
          totalCostMin = (totalCostMin ?? 0) + item.priceMinEtb;
          totalCostMax = (totalCostMax ?? 0) + item.priceMaxEtb;
        }
        const sumField = (field: 'calories' | 'protein' | 'carbs' | 'fat' | 'fiber'): number | null => {
          const values = enrichedItems.map((item) => item[field]);
          if (values.some((value) => value === null || value === undefined)) return null;
          return round(values.reduce((sum: number, value) => sum + Number(value), 0), 1);
        };

        const plate = buildPlateForItems(
          enrichedItems.map((item) => ({
            foodId: item.foodId,
            foodName: item.foodName,
            foodNameAm: item.foodNameAm,
            portionName: item.portionName,
            quantity: item.quantity,
            itemRole: item.itemRole,
            menuRole: item.menuRole,
          })),
          mealType,
        );

        const itemsWithPlate = enrichedItems.map((item) => ({
          ...item,
          plateKey: plate.key,
          plateTitle: plate.title,
          plateImageUrl: plate.imageUrl,
        }));

        return {
          mealType,
          mealLabel: mealLabel(mealType),
          plate,
          items: itemsWithPlate,
          totals: {
            calories: sumField('calories'),
            protein: sumField('protein'),
            carbs: sumField('carbs'),
            fat: sumField('fat'),
            fiber: sumField('fiber'),
            priceMinEtb: round(totalCostMin, 2),
            priceMaxEtb: round(totalCostMax, 2),
          },
          suggestion: suggestion
            ? {
                id: suggestion.id,
                budgetStatus: suggestion.budgetStatus || payload?.budget?.status || null,
                nutritionStatus: suggestion.nutritionStatus || payload?.nutritionalSuitability?.status || null,
                nutritionLabel: payload?.nutritionalSuitability?.label || null,
                nutritionNotes: Array.isArray(payload?.nutritionalSuitability?.notes)
                  ? payload.nutritionalSuitability.notes
                  : [],
                reason: payload?.reason || null,
                budgetNote: payload?.budget?.note || null,
                mealBudgetEtb: payload?.budget?.mealBudgetEtb ?? null,
                dataQuality: payload?.dataQuality || null,
                targetCalories: payload?.selection?.targetCalories ?? null,
                targetProtein: payload?.selection?.targetProtein ?? null,
                calorieCoverage: payload?.selection?.calorieCoverage ?? null,
                proteinCoverage: payload?.selection?.proteinCoverage ?? null,
              }
            : null,
        };
      });

    return {
      id: plan.id,
      date: addisDateKey(plan.date),
      totalCalories: safeNumber(plan.totalCalories),
      totalProtein: safeNumber(plan.totalProtein),
      totalCarbs: safeNumber(plan.totalCarbs),
      totalFat: safeNumber(plan.totalFat),
      estimatedCostMinEtb: safeNumber(plan.estimatedCostMinEtb),
      estimatedCostMaxEtb: safeNumber(plan.estimatedCostMaxEtb),
      budgetEtb: safeNumber(plan.budgetEtb),
      budgetStatus: plan.budgetStatus || 'not_evaluated',
      nutritionCompleteness: plan.nutritionCompleteness || 'unknown',
      meals,
    };
  });

  return {
    user: {
      ...profile,
      initials: String(user.name || '?')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || '')
        .join(''),
    },
    plan: {
      ...summary,
      region: catalog.region,
      days,
    },
  };
}

async function listPlates() {
  const [users, catalog] = await Promise.all([
    prisma.app_users.findMany({
      where: demoUserWhere(),
      select: { user_id: true, name: true },
    }),
    getCatalog(),
  ]);
  const userIds = users.map((user) => user.user_id);
  const userNameById = new Map(users.map((user) => [user.user_id, user.name]));
  const plans = userIds.length
    ? await prisma.mealPlan.findMany({
        where: { userId: { in: userIds } },
        orderBy: { date: 'asc' },
        include: { items: true },
      })
    : [];

  const byKey = new Map<string, any>();
  for (const plan of plans) {
    const itemsByMeal = new Map<string, any[]>();
    for (const item of plan.items ?? []) {
      const mealType = String(item.mealType || 'meal');
      const list = itemsByMeal.get(mealType) ?? [];
      list.push(item);
      itemsByMeal.set(mealType, list);
    }
    for (const [mealType, rawItems] of itemsByMeal) {
      const items = rawItems.map((item) => ({
        foodId: String(item.foodId),
        foodName: item.foodName,
        foodNameAm: item.foodNameAm,
        portionName: item.portionName,
        quantity: Number(item.quantity) || 1,
        itemRole: item.itemRole,
        menuRole: catalog.byId.get(String(item.foodId))?.menu_role ?? null,
      }));
      const plate = buildPlateForItems(items, mealType);
      const existing = byKey.get(plate.key);
      const period = mealLabel(mealType);
      if (existing) {
        existing.uses += 1;
        existing.mealPeriods.add(period);
        existing.usedByUsers.add(userNameById.get(plan.userId) || 'Demo user');
        continue;
      }
      byKey.set(plate.key, {
        ...plate,
        mealPeriods: new Set([period]),
        uses: 1,
        usedByUsers: new Set([userNameById.get(plan.userId) || 'Demo user']),
        exampleUser: {
          id: String(plan.userId),
          name: userNameById.get(plan.userId) || 'Demo user',
          date: addisDateKey(plan.date),
        },
      });
    }
  }

  const plates = Array.from(byKey.values())
    .map((plate) => ({
      ...plate,
      mealPeriods: Array.from(plate.mealPeriods),
      usedByUsers: Array.from(plate.usedByUsers),
      hasImage: Boolean(plate.imageUrl),
    }))
    .sort(
      (a, b) =>
        Number(a.hasImage) - Number(b.hasImage) ||
        b.uses - a.uses ||
        String(a.title).localeCompare(String(b.title)),
    );
  const missingImages = plates.filter((plate) => !plate.hasImage).length;
  return {
    region: catalog.region,
    total: plates.length,
    withImages: plates.length - missingImages,
    missingImages,
    plates,
  };
}

async function listFoods() {
  const catalog = await getCatalog();
  const foods = catalog.foods
    .filter((food) => food.is_active && Boolean(food.menu_role))
    .map((food) => {
      const calc = catalog.calculation.items[String(food.id)];
      const summary = computeFoodSummary(food, calc, catalog.region);
      const image = resolveFoodImage(String(food.id), food.name, food.image_url ?? null);
      return {
        id: String(food.id),
        name: food.name,
        nameAm: food.name_am || null,
        description: food.description || null,
        menuRole: food.menu_role || null,
        mealType: food.meal_type || null,
        preparationType: food.preparation_type || null,
        requiresCooking: food.requires_cooking ?? null,
        imageUrl: image.url,
        imageSource: image.source,
        hasImage: Boolean(image.url),
        localFilename: image.localFilename,
        servingLabel: summary.servingLabel,
        servingGrams: summary.servingGrams,
        calories: summary.perServing.macros.calories_kcal,
        protein: summary.perServing.macros.protein_g,
        carbs: summary.perServing.macros.carbs_g,
        fat: summary.perServing.macros.fat_g,
        fiber: summary.perServing.macros.fiber_g,
        price: summary.cost,
      };
    })
    .sort((a, b) => {
      const roleOrder = (role: string | null) => (role === 'main_prepared' ? 0 : role === 'simple_addon' ? 1 : 2);
      return roleOrder(a.menuRole) - roleOrder(b.menuRole) || a.name.localeCompare(b.name);
    });
  const missingImages = foods.filter((food) => !food.hasImage).length;
  return {
    region: catalog.region,
    total: foods.length,
    missingImages,
    foods,
  };
}

async function getFoodDetail(foodId: string) {
  const [catalog, recipe, rules, demoUseRows] = await Promise.all([
    getCatalog(),
    prisma.foods.findUnique({
      where: { food_id: foodId },
      include: {
        food_categories: true,
        food_macronutrients: true,
        food_micronutrients: true,
        food_nutrient_sources: true,
        food_portions: true,
        food_prices: true,
        food_allergens: { include: { allergens: true } },
        food_tag_map: { include: { food_tags: true } },
        food_meal_suitability: { include: { meal_types: true } },
        food_goal_scores: true,
        food_quality_metrics: true,
        food_macro_index: true,
        food_availability: true,
        food_usage_stats: true,
        recipes: {
          include: {
            recipe_ingredients: true,
            recipe_steps: { orderBy: { step_number: 'asc' } },
            recipe_nutrition_summary: true,
          },
        },
      },
    }),
    prisma.food_pairing_rules.findMany({ where: { food_id: foodId } }).catch(() => []),
    prisma.$queryRawUnsafe<any[]>(
      `SELECT COUNT(DISTINCT mp.id)::int AS plan_days, COUNT(mpi.id)::int AS plan_items
         FROM "MealPlanItem" mpi
         JOIN "MealPlan" mp ON mp.id = mpi."mealPlanId"
         JOIN app_users u ON u.user_id = mp."userId"
        WHERE mpi."foodId" = $1::uuid
          AND u.email LIKE $2 AND u.email LIKE $3`,
      foodId,
      `${DEMO_EMAIL_STARTS_WITH}%`,
      `%${DEMO_EMAIL_ENDS_WITH}`,
    ).catch(() => []),
  ]);
  if (!recipe) return null;

  const foodDef = catalog.byId.get(String(foodId)) || null;
  const calc = catalog.calculation.items[String(foodId)];
  const summary = foodDef
    ? computeFoodSummary(foodDef, calc, catalog.region)
    : null;
  const image = resolveFoodImage(
    String(foodId),
    recipe.name,
    recipe.image_url || foodDef?.image_url || null,
  );

  const relatedIds = Array.from(
    new Set(
      rules
        .map((rule: any) => (rule.related_food_id ? String(rule.related_food_id) : null))
        .filter((value): value is string => Boolean(value)),
    ),
  );
  const relatedFoods = relatedIds.length
    ? await prisma.foods.findMany({
        where: { food_id: { in: relatedIds } },
        select: { food_id: true, name: true },
      })
    : [];
  const relatedNames = new Map(relatedFoods.map((row: any) => [String(row.food_id), row.name]));

  const rawRecipe = recipe.recipes;
  const recipeLines = rawRecipe
    ? (calc?.recipe?.lines ?? rawRecipe.recipe_ingredients.map((line: any) => ({
        ref: line.food_id,
        name: catalog.byId.get(String(line.food_id))?.name || 'Ingredient',
        quantity: Number(line.quantity),
        unit: line.unit,
        grams_equivalent: Number(line.grams_equivalent),
        weight_basis: line.weight_basis,
        role: line.role ?? null,
        purchased_grams: null,
        price_etb: null,
        price_min_etb: null,
        price_max_etb: null,
      })))
    : [];

  const macros = (row: any) => {
    if (!row) return null;
    const result: any = {};
    for (const key of MACRO_KEYS) result[key] = safeNumber(row[key]);
    return result;
  };
  const micros = (row: any) => {
    if (!row) return null;
    const result: any = {};
    for (const key of MICRO_KEYS) result[key] = safeNumber(row[key]);
    return result;
  };

  const usage = Array.isArray(demoUseRows) && demoUseRows[0] ? demoUseRows[0] : { plan_days: 0, plan_items: 0 };

  return {
    id: String(recipe.food_id),
    name: recipe.name,
    nameAm: recipe.name_am || null,
    scientificName: recipe.scientific_name || null,
    description: recipe.description || null,
    descriptionAm: recipe.description_am || null,
    category: recipe.food_categories?.name || null,
    foodCulture: recipe.food_culture || null,
    foodType: recipe.food_type || null,
    menuRole: recipe.menu_role || null,
    isActive: Boolean(recipe.is_active),
    isRecipe: Boolean(recipe.is_recipe),
    isPlannerEligible: Boolean(calc?.is_planner_eligible),
    imageUrl: image.url,
    imageSource: image.source,
    localFilename: image.localFilename,
    imageNote: image.url ? null : 'No image yet — generate one with GenAI and upload it here.',
    mealType: recipe.meal_type || null,
    preparationType: recipe.preparation_type || null,
    requiresCooking: recipe.requires_cooking ?? null,
    vehicleType: recipe.vehicle_type || null,
    budgetTier: recipe.budget_tier || null,
    spiceLevel: recipe.spice_level || null,
    servingUnit: recipe.serving_unit || null,
    servingVolumeMl: safeNumber(recipe.serving_volume_ml),
    mealReplacementAllowed: recipe.meal_replacement_allowed ?? null,
    maxPerWeek: safeNumber(recipe.max_per_week),
    cookedYieldFactor: safeNumber(recipe.cooked_yield_factor),
    cookedYieldSource: recipe.cooked_yield_source || null,
    pricePerPortionEtb: safeNumber(recipe.price_per_portion_etb),
    createdAt: recipe.created_at,
    updatedAt: recipe.updated_at,
    nutrition: summary
      ? {
          servingGrams: summary.servingGrams,
          servingLabel: summary.servingLabel,
          source: summary.nutritionSource,
          perServing: summary.perServing,
          per100g: summary.per100g,
        }
      : null,
    price: summary
      ? {
          ...summary.cost,
          pricePerPortionEtb: safeNumber(recipe.price_per_portion_etb),
          foodPrices: (recipe.food_prices ?? []).map((price: any) => ({
            region: price.region,
            avgPricePerKg: safeNumber(price.avg_price_per_kg),
            minPricePerKg: safeNumber(price.min_price_per_kg),
            maxPricePerKg: safeNumber(price.max_price_per_kg),
            source: price.source || null,
            lastUpdated: price.last_updated ?? null,
          })),
          recipeCost: rawRecipe
            ? {
                region: rawRecipe.cost_region || null,
                totalEtb: safeNumber(rawRecipe.cost_total_etb),
                perServingEtb: safeNumber(rawRecipe.cost_per_serving_etb),
                calculatedAt: rawRecipe.cost_calculated_at || null,
              }
            : null,
        }
      : null,
    rawNutrition: {
      macrosPer100g: macros(recipe.food_macronutrients),
      microsPer100g: micros(recipe.food_micronutrients),
      summaryPerServing: rawRecipe?.recipe_nutrition_summary
        ? {
            caloriesKcal: safeNumber(rawRecipe.recipe_nutrition_summary.calories_kcal),
            proteinG: safeNumber(rawRecipe.recipe_nutrition_summary.protein_g),
            carbsG: safeNumber(rawRecipe.recipe_nutrition_summary.carbs_g),
            fatG: safeNumber(rawRecipe.recipe_nutrition_summary.fat_g),
            fiberG: safeNumber(rawRecipe.recipe_nutrition_summary.fiber_g),
            sugarG: safeNumber(rawRecipe.recipe_nutrition_summary.sugar_g),
            sodiumMg: safeNumber(rawRecipe.recipe_nutrition_summary.sodium_mg),
          }
        : null,
    },
    tags: (recipe.food_tag_map ?? []).map((entry: any) => ({
      name: entry.food_tags?.name || 'tag',
      verified: Boolean(entry.is_verified),
      source: entry.verified_source || null,
      verifiedAt: entry.verified_at || null,
    })),
    verifiedTags: (recipe.food_tag_map ?? [])
      .filter((entry: any) => entry.is_verified)
      .map((entry: any) => entry.food_tags?.name)
      .filter(Boolean),
    allergens: (recipe.food_allergens ?? []).map((entry: any) => entry.allergens?.name).filter(Boolean),
    mealSuitability: (recipe.food_meal_suitability ?? []).map((entry: any) => ({
      mealType: entry.meal_types?.name || 'meal',
      score: safeNumber(entry.suitability_score),
    })),
    portions: (recipe.food_portions ?? []).map((portion: any) => ({
      name: portion.portion_name,
      nameAm: portion.portion_name_am || null,
      type: portion.portion_type,
      gramsEquivalent: safeNumber(portion.grams_equivalent),
      isDefault: Boolean(portion.is_default),
      pairKey: portion.pair_key || null,
    })),
    nutrientSources: (recipe.food_nutrient_sources ?? []).map((source: any) => ({
      nutrientGroup: source.nutrient_group,
      name: source.source_name,
      ref: source.source_ref || null,
      date: source.source_date || null,
    })),
    sourceTrace: (calc?.source_trace ?? []).map((entry: any) => ({
      foodName: entry.food_name,
      nutrientGroup: entry.nutrient_group,
      sourceName: entry.source?.name || null,
      sourceRef: entry.source?.ref || null,
    })),
    recipe: rawRecipe
      ? {
          id: rawRecipe.recipe_id,
          servings: rawRecipe.servings,
          finalWeightG: safeNumber(rawRecipe.final_weight_g),
          finalWeightSource: rawRecipe.final_weight_source || null,
          prepTimeMin: safeNumber(rawRecipe.prep_time_min),
          cookTimeMin: safeNumber(rawRecipe.cook_time_min),
          difficulty: rawRecipe.difficulty || null,
          costPerServingEtb: safeNumber(rawRecipe.cost_per_serving_etb),
          costTotalEtb: safeNumber(rawRecipe.cost_total_etb),
          costRegion: rawRecipe.cost_region || null,
          ingredients: recipeLines.map((line: any) => ({
            foodId: String(line.ref),
            name: line.name,
            quantity: safeNumber(line.quantity),
            unit: line.unit,
            gramsEquivalent: safeNumber(line.grams_equivalent),
            weightBasis: line.weight_basis,
            role: line.role || null,
            purchasedGrams: safeNumber(line.purchased_grams),
            priceEtb: safeNumber(line.price_etb),
            priceMinEtb: safeNumber(line.price_min_etb),
            priceMaxEtb: safeNumber(line.price_max_etb),
          })),
          steps: (rawRecipe.recipe_steps ?? []).map((step: any) => ({
            stepNumber: step.step_number,
            instruction: step.instruction,
            instructionAm: step.instruction_am || null,
            durationMinutes: safeNumber(step.duration_minutes),
          })),
        }
      : null,
    pairingRules: rules.map((rule: any) => ({
      ruleType: rule.rule_type,
      mealPeriod: rule.meal_period || null,
      source: rule.source || null,
      relatedFoodId: rule.related_food_id ? String(rule.related_food_id) : null,
      relatedFoodName: rule.related_food_id ? relatedNames.get(String(rule.related_food_id)) || null : null,
      relatedCategoryId: rule.related_category_id ? String(rule.related_category_id) : null,
    })),
    goalScores: recipe.food_goal_scores
      ? {
          fatLossScore: safeNumber(recipe.food_goal_scores.fat_loss_score),
          muscleGainScore: safeNumber(recipe.food_goal_scores.muscle_gain_score),
          enduranceScore: safeNumber(recipe.food_goal_scores.endurance_score),
          heartHealthScore: safeNumber(recipe.food_goal_scores.heart_health_score),
          diabetesScore: safeNumber(recipe.food_goal_scores.diabetes_score),
        }
      : null,
    qualityMetrics: recipe.food_quality_metrics
      ? {
          glycemicIndex: safeNumber(recipe.food_quality_metrics.glycemic_index),
          glycemicLoad: safeNumber(recipe.food_quality_metrics.glycemic_load),
          satietyScore: safeNumber(recipe.food_quality_metrics.satiety_score),
          inflammationScore: safeNumber(recipe.food_quality_metrics.inflammation_score),
          nutrientDensityScore: safeNumber(recipe.food_quality_metrics.nutrient_density_score),
          proteinQualityScore: safeNumber(recipe.food_quality_metrics.protein_quality_score),
        }
      : null,
    macroIndex: recipe.food_macro_index
      ? {
          proteinDensity: safeNumber(recipe.food_macro_index.protein_density),
          carbDensity: safeNumber(recipe.food_macro_index.carb_density),
          fatDensity: safeNumber(recipe.food_macro_index.fat_density),
          calorieDensity: safeNumber(recipe.food_macro_index.calorie_density),
          fiberDensity: safeNumber(recipe.food_macro_index.fiber_density),
        }
      : null,
    availability: (recipe.food_availability ?? []).map((row: any) => ({
      region: row.region,
      availabilityScore: safeNumber(row.availability_score),
      marketType: row.market_type || null,
    })),
    usageStats: recipe.food_usage_stats
      ? {
          timesRecommended: safeNumber(recipe.food_usage_stats.times_recommended),
          timesSelected: safeNumber(recipe.food_usage_stats.times_selected),
          timesSkipped: safeNumber(recipe.food_usage_stats.times_skipped),
          lastUsed: recipe.food_usage_stats.last_used || null,
        }
      : null,
    demoPlanUsage: {
      planDays: Number(usage.plan_days || 0),
      planItems: Number(usage.plan_items || 0),
    },
  };
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(payload);
}

function sendFile(res: http.ServerResponse, filePath: string): void {
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const data = fs.readFileSync(filePath);
  res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-cache' });
  res.end(data);
}

function safePublicFile(relativePath: string): string | null {
  const safeRel = path.normalize(relativePath).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, safeRel);
  const resolved = path.resolve(filePath);
  const publicRoot = path.resolve(PUBLIC_DIR);
  if (!resolved.startsWith(publicRoot + path.sep) && resolved !== publicRoot) return null;
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) return null;
  return resolved;
}

async function readJsonBody(req: http.IncomingMessage, maxBytes = 20 * 1024 * 1024): Promise<any> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.length;
    if (total > maxBytes) throw new Error('Request body is too large (max 20 MB).');
    chunks.push(buffer);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text.trim()) return {};
  return JSON.parse(text);
}

async function handleImageUpload(req: http.IncomingMessage, res: http.ServerResponse, foodId: string) {
  const food = await prisma.foods.findUnique({ where: { food_id: foodId }, select: { name: true } });
  if (!food) {
    sendJson(res, 404, { error: 'Food not found' });
    return;
  }
  const body = await readJsonBody(req);
  const dataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl.trim() : '';
  const match = dataUrl.match(/^data:image\/(png|jpe?g|webp|svg\+xml);base64,(.+)$/i);
  if (!match) {
    sendJson(res, 400, { error: 'Expected a base64 data URL for PNG, JPEG, WebP or SVG.' });
    return;
  }
  const mime = match[1].toLowerCase();
  const ext = mime === 'jpeg' ? 'jpg' : mime === 'svg+xml' ? 'svg' : mime;
  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length) {
    sendJson(res, 400, { error: 'Image file is empty.' });
    return;
  }
  fs.mkdirSync(FOOD_IMAGE_DIR, { recursive: true });
  for (const existingExt of LOCAL_IMAGE_EXTS) {
    const existingFile = path.join(FOOD_IMAGE_DIR, `${foodId}.${existingExt}`);
    if (fs.existsSync(existingFile)) fs.unlinkSync(existingFile);
  }
  const filename = `${foodId}.${ext}`;
  fs.writeFileSync(path.join(FOOD_IMAGE_DIR, filename), buffer);
  const imageUrl = `/food-images/${filename}`;
  sendJson(res, 200, {
    ok: true,
    foodId,
    imageUrl,
    filename,
    bytes: buffer.length,
    message: `Saved image for ${food.name}.`,
  });
}

async function handleImageDelete(res: http.ServerResponse, foodId: string) {
  const food = await prisma.foods.findUnique({ where: { food_id: foodId }, select: { name: true } });
  if (!food) {
    sendJson(res, 404, { error: 'Food not found' });
    return;
  }
  const bases = [String(foodId), slugify(food.name)].filter(Boolean);
  let removed = 0;
  for (const base of bases) {
    for (const ext of LOCAL_IMAGE_EXTS) {
      const target = path.join(FOOD_IMAGE_DIR, `${base}.${ext}`);
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
        removed += 1;
      }
    }
  }
  sendJson(res, 200, { ok: true, removed, foodId });
}

function validPlateKey(value: unknown): string | null {
  const key = String(value || '').trim();
  return /^plate_[a-f0-9]{6,40}$/i.test(key) ? key : null;
}

async function handlePlateImageUpload(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  rawPlateKey: string,
) {
  const plateKey = validPlateKey(rawPlateKey);
  if (!plateKey) {
    sendJson(res, 400, { error: 'Invalid plate key.' });
    return;
  }
  const body = await readJsonBody(req);
  const dataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl.trim() : '';
  const match = dataUrl.match(/^data:image\/(png|jpe?g|webp|svg\+xml);base64,(.+)$/i);
  if (!match) {
    sendJson(res, 400, { error: 'Expected a base64 data URL for PNG, JPEG, WebP or SVG.' });
    return;
  }
  const mime = match[1].toLowerCase();
  const ext = mime === 'jpeg' ? 'jpg' : mime === 'svg+xml' ? 'svg' : mime;
  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length) {
    sendJson(res, 400, { error: 'Image file is empty.' });
    return;
  }
  fs.mkdirSync(PLATE_IMAGE_DIR, { recursive: true });
  for (const existingExt of LOCAL_IMAGE_EXTS) {
    const existingFile = path.join(PLATE_IMAGE_DIR, `${plateKey}.${existingExt}`);
    if (fs.existsSync(existingFile)) fs.unlinkSync(existingFile);
  }
  const filename = `${plateKey}.${ext}`;
  fs.writeFileSync(path.join(PLATE_IMAGE_DIR, filename), buffer);
  sendJson(res, 200, {
    ok: true,
    plateKey,
    imageUrl: `/plate-images/${filename}`,
    filename,
    bytes: buffer.length,
    message: 'Saved plate image.',
  });
}

async function handlePlateImageDelete(res: http.ServerResponse, rawPlateKey: string) {
  const plateKey = validPlateKey(rawPlateKey);
  if (!plateKey) {
    sendJson(res, 400, { error: 'Invalid plate key.' });
    return;
  }
  let removed = 0;
  for (const ext of LOCAL_IMAGE_EXTS) {
    const target = path.join(PLATE_IMAGE_DIR, `${plateKey}.${ext}`);
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
      removed += 1;
    }
  }
  sendJson(res, 200, { ok: true, removed, plateKey });
}

const server = http.createServer(async (req, res) => {
  try {
    const method = (req.method || 'GET').toUpperCase();
    const requestUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(requestUrl.pathname);

    if (method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,HEAD,POST,DELETE,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      });
      res.end();
      return;
    }

    if (method !== 'GET' && method !== 'HEAD') {
      const uploadMatch = pathname.match(/^\/api\/foods\/([^/]+)\/image$/);
      if (uploadMatch && method === 'POST') {
        try {
          await handleImageUpload(req, res, uploadMatch[1]);
        } catch (error) {
          sendJson(res, 400, { error: error instanceof Error ? error.message : String(error) });
        }
        return;
      }
      if (uploadMatch && method === 'DELETE') {
        await handleImageDelete(res, uploadMatch[1]);
        return;
      }
      const plateMatch = pathname.match(/^\/api\/plates\/([^/]+)\/image$/);
      if (plateMatch && method === 'POST') {
        try {
          await handlePlateImageUpload(req, res, plateMatch[1]);
        } catch (error) {
          sendJson(res, 400, { error: error instanceof Error ? error.message : String(error) });
        }
        return;
      }
      if (plateMatch && method === 'DELETE') {
        await handlePlateImageDelete(res, plateMatch[1]);
        return;
      }
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    if (pathname === '/api/health') {
      sendJson(res, 200, { ok: true, default_region: DEFAULT_REGION, service: 'HAIIL Nutrition Lab' });
      return;
    }

    if (pathname === '/api/overview') {
      const [users, catalog] = await Promise.all([listDemoUsers(), getCatalog()]);
      const [foods, plates] = await Promise.all([listFoods(), listPlates()]);
      const planDays = users.reduce((sum, user) => sum + user.plan.days, 0);
      const missingImageFoods = foods.foods.filter((food) => !food.hasImage);
      sendJson(res, 200, {
        demoUsers: users.length,
        demoPlanDays: planDays,
        demoUsersWithPlans: users.filter((user) => user.plan.days > 0).length,
        recommendedFoods: foods.total,
        mainCount: foods.foods.filter((food) => food.menuRole === 'main_prepared').length,
        addonCount: foods.foods.filter((food) => food.menuRole === 'simple_addon').length,
        withImageCount: foods.total - foods.missingImages,
        missingImageCount: foods.missingImages,
        missingImages: missingImageFoods.map((food) => ({ id: food.id, name: food.name, menuRole: food.menuRole })),
        platesTotal: plates.total,
        platesWithImages: plates.withImages,
        missingPlateImages: plates.missingImages,
        region: catalog.region,
        generatedAt: new Date().toISOString(),
      });
      return;
    }

    if (pathname === '/api/demo-users') {
      const users = await listDemoUsers();
      sendJson(res, 200, { users, generated_at: new Date().toISOString() });
      return;
    }

    const userMatch = pathname.match(/^\/api\/demo-users\/([^/]+)$/);
    if (userMatch) {
      const detail = await getDemoUserDetail(userMatch[1]);
      if (!detail) {
        sendJson(res, 404, { error: 'Demo user not found' });
        return;
      }
      sendJson(res, 200, detail);
      return;
    }

    if (pathname === '/api/plates') {
      const payload = await listPlates();
      sendJson(res, 200, payload);
      return;
    }

    if (pathname === '/api/foods') {
      const payload = await listFoods();
      sendJson(res, 200, payload);
      return;
    }

    const foodMatch = pathname.match(/^\/api\/foods\/([^/]+)$/);
    if (foodMatch) {
      const detail = await getFoodDetail(foodMatch[1]);
      if (!detail) {
        sendJson(res, 404, { error: 'Food not found' });
        return;
      }
      sendJson(res, 200, detail);
      return;
    }

    if (pathname === '/' || pathname === '/index.html') {
      sendFile(res, path.join(PUBLIC_DIR, 'index.html'));
      return;
    }

    if (pathname.startsWith('/plate-images/')) {
      const relative = path.join('plate-images', pathname.slice('/plate-images/'.length));
      const safe = safePublicFile(relative);
      if (safe) {
        sendFile(res, safe);
        return;
      }
      sendJson(res, 404, { error: 'File not found' });
      return;
    }

    if (pathname.startsWith('/food-images/')) {
      const relative = path.join('food-images', pathname.slice('/food-images/'.length));
      const safe = safePublicFile(relative);
      if (safe) {
        sendFile(res, safe);
        return;
      }
      sendJson(res, 404, { error: 'File not found' });
      return;
    }

    if (pathname.startsWith('/static/')) {
      const safe = safePublicFile(pathname.slice('/static/'.length));
      if (safe) {
        sendFile(res, safe);
        return;
      }
      sendJson(res, 404, { error: 'File not found' });
      return;
    }

    const directFile = safePublicFile(pathname.replace(/^\/+/, ''));
    if (directFile) {
      sendFile(res, directFile);
      return;
    }

    // SPA fallback for client-side routes: /users/:id, /foods, /missing-images.
    if (method === 'GET' && !pathname.startsWith('/api/')) {
      sendFile(res, path.join(PUBLIC_DIR, 'index.html'));
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[site] request error:', error);
    if (!res.headersSent) sendJson(res, 500, { error: message });
    else res.end();
  }
});

async function start() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is missing in haiil-backend/.env');
  }
  fs.mkdirSync(FOOD_IMAGE_DIR, { recursive: true });
  fs.mkdirSync(PLATE_IMAGE_DIR, { recursive: true });
  await prisma.$connect();
  await new Promise<void>((resolve) => {
    server.listen(PORT, HOST, () => resolve());
  });
  console.log(`\nHAIIL Nutrition Lab running:`);
  console.log(`  http://localhost:${PORT}`);
  console.log(`  Demo users: http://localhost:${PORT}/  |  Recommended foods: http://localhost:${PORT}/foods`);
  console.log(`  Price region: ${DEFAULT_REGION}`);
  console.log('  Press Ctrl+C to stop.\n');
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => {
      prisma
        .$disconnect()
        .catch(() => {})
        .finally(() => process.exit(0));
    });
  });
}

start().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
