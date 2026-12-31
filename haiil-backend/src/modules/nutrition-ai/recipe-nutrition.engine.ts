// Pure, DB-independent recipe nutrition engine for the three-level model:
//
//   ingredient -> prepared food -> dish
//
// The engine knows nothing about Prisma, SQL or the current database schema.
// It can therefore be tested and wired to persistence later without changing
// any of these rules:
//
//  - ingredient macros/micros are always per 100 g of edible food
//  - recipe total = sum(per_100g * grams_equivalent / 100)
//  - recipe per 100 g = total * 100 / weighed cooked (final) weight
//  - recipe_nutrition_summary = totals / servings
//  - unknown nutrients stay null (never 0) and required data fails loudly
//  - every ingredient value needs a named source
//  - allergens are the union of all (nested) ingredient allergens
//  - vegan / fasting_friendly / gluten_free only when every ingredient is
//    verified for that tag; color_* tags are collected via tags
//  - price = sum(avg_price_per_kg * purchased_grams / 1000) for one region;
//    purchased grams include waste and are raw weight before cooking, using
//    an explicitly measured cooked yield factor (never guessed)
//  - recipes containing themselves directly or indirectly are rejected
//  - only active foods/dishes are planner-eligible; ingredients never are

export const CORE_MACRO_KEYS = [
  'calories_kcal',
  'protein_g',
  'carbs_g',
  'fat_g',
] as const;
export type CoreMacroKey = (typeof CORE_MACRO_KEYS)[number];

export const OPTIONAL_MACRO_KEYS = [
  'fiber_g',
  'sugar_g',
  'saturated_fat_g',
  'trans_fat_g',
  'cholesterol_mg',
] as const;
export type OptionalMacroKey = (typeof OPTIONAL_MACRO_KEYS)[number];

export const MACRO_KEYS = [
  ...CORE_MACRO_KEYS,
  ...OPTIONAL_MACRO_KEYS,
] as const;
export type MacroKey = (typeof MACRO_KEYS)[number];
export type MacroValues = Record<MacroKey, number | null>;

export const MICRO_KEYS = [
  'sodium_mg',
  'potassium_mg',
  'calcium_mg',
  'iron_mg',
  'magnesium_mg',
  'zinc_mg',
  'phosphorus_mg',
  'vitamin_a_mcg',
  'vitamin_c_mg',
  'vitamin_d_iu',
  'vitamin_b12_mcg',
  'folate_mcg',
] as const;
export type MicroKey = (typeof MICRO_KEYS)[number];
export type MicroValues = Record<MicroKey, number | null>;

export type FoodType = 'ingredient' | 'prepared_food' | 'dish';
export type WeightBasis = 'edible' | 'as_bought' | 'raw' | 'cooked';
export type PortionType = 'edible' | 'as_bought' | 'cooked';

export interface NutrientSource {
  name: string;
  ref?: string | null;
  date?: string | null;
}

export interface NutrientSources {
  macros?: NutrientSource | null;
  micros?: NutrientSource | null;
}

export interface PortionInput {
  portion_name: string;
  grams_equivalent: number;
  portion_type?: PortionType;
  /** Portions sharing a pair_key describe the same physical item, e.g. one
   *  avocado edible (100 g) and one avocado as bought (125 g). */
  pair_key?: string;
  is_default?: boolean;
}

export interface PriceInput {
  region: string;
  avg_price_per_kg: number | null;
  min_price_per_kg?: number | null;
  max_price_per_kg?: number | null;
  source?: string | null;
  last_updated?: string | null;
}

export interface RecipeIngredientInput {
  ref: string;
  quantity: number;
  unit: string;
  grams_equivalent: number;
  role?: string;
  /** What the grams_equivalent refers to. Defaults to 'edible'. */
  weight_basis?: WeightBasis;
}

export interface RecipeStepInput {
  step_number: number;
  instruction: string;
  instruction_am?: string | null;
  duration_minutes?: number | null;
}

export interface RecipeInput {
  servings: number;
  /** Weighed final (cooked) weight of the whole recipe in grams. Required. */
  final_weight_g?: number | null;
  ingredients: RecipeIngredientInput[];
  prep_time_min?: number | null;
  cook_time_min?: number | null;
  steps?: RecipeStepInput[];
}

export interface FoodDefinition {
  id: string;
  name: string;
  name_am?: string | null;
  /** Optional catalog category name used by suggestion variety rules. */
  category?: string | null;
  /** Catalog category id used to match category-level pairing rules. */
  category_id?: string | null;
  description?: string | null;
  description_am?: string | null;
  image_url?: string | null;
  food_type: FoodType;
  is_active: boolean;
  is_recipe?: boolean;
  /** Meal-period suitability label (breakfast | lunch | dinner | snack | any). */
  meal_type?: string | null;
  /** Optional per-period suitability scores from food_meal_suitability. */
  meal_suitability?: Record<string, number> | null;
  /** Display-only serving metadata; never used for nutrient calculations. */
  vehicle_type?: string | null;
  /** Menu classification kept separate from food_type and nutritional role. */
  menu_role?: 'main_prepared' | 'simple_addon' | 'drinkable' | string | null;
  preparation_type?: string | null;
  requires_cooking?: boolean | null;
  serving_unit?: 'g' | 'ml' | string | null;
  serving_volume_ml?: number | null;
  meal_replacement_allowed?: boolean | null;
  max_per_week?: number | null;
  /** Direct per-100-g values for ingredients (and foods without a recipe). */
  macros_per_100g?: Partial<Record<MacroKey, number | null>> | null;
  micros_per_100g?: Partial<Record<MicroKey, number | null>> | null;
  sources?: NutrientSources;
  allergens?: string[];
  tags?: string[];
  /** Tags actually verified for this ingredient (e.g. vegan, gluten_free). */
  verified_tags?: string[];
  portions?: PortionInput[];
  prices?: PriceInput[];
  /** Measured cooked_g / raw_edible_g. Needed to price cooked-basis lines. */
  cooked_yield_factor?: number | null;
  cooked_yield_source?: string | null;
  recipe?: RecipeInput | null;
  /** Verified optional pairing rules from food_pairing_rules. */
  pairing_rules?: Array<{
    rule_type: 'pair' | 'avoid' | string;
    related_food_id?: string | null;
    related_category_id?: string | null;
    meal_period?: string | null;
    source?: string | null;
  }>;
}

export interface CatalogInput {
  foods: FoodDefinition[];
  region?: string | null;
}

export const CALCULATION_ERROR_CODES = [
  'INVALID_INPUT',
  'INVALID_REFERENCE',
  'MISSING_NUTRIENT_DATA',
  'MISSING_REQUIRED_NUTRIENT',
  'INVALID_NUTRIENT',
  'MISSING_SOURCE',
  'MISSING_FINAL_WEIGHT',
  'EMPTY_RECIPE',
  'CYCLE_DETECTED',
  'MISSING_PORTION',
  'MISSING_YIELD',
  'MISSING_PRICE',
] as const;
export type CalculationErrorCode = (typeof CALCULATION_ERROR_CODES)[number];

export class NutritionCalculationError extends Error {
  readonly code: CalculationErrorCode;
  readonly path: string[];

  constructor(code: CalculationErrorCode, message: string, path: string[] = []) {
    super(path.length ? `${message} (path: ${path.join(' -> ')})` : message);
    this.name = 'NutritionCalculationError';
    this.code = code;
    this.path = path;
  }
}

export interface NutrientValues {
  macros: MacroValues;
  micros: MicroValues;
}

export interface SourceTraceEntry {
  food_id: string;
  food_name: string;
  nutrient_group: 'macros' | 'micros';
  source: NutrientSource;
}

export interface RecipeLineBreakdown {
  ref: string;
  name: string;
  quantity: number;
  unit: string;
  grams_equivalent: number;
  weight_basis: WeightBasis;
  role: string | null;
  /** Contribution of this line to the whole recipe. */
  nutrients: NutrientValues;
  /** As-bought grams used for pricing (null for nested recipes). */
  purchased_grams: number | null;
  price_etb: number | null;
  price_min_etb: number | null;
  price_max_etb: number | null;
}

export interface RecipeNutritionSummary {
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number | null;
  sugar_g: number | null;
  sodium_mg: number | null;
}

export interface RecipePrice {
  region: string;
  total_etb: number;
  per_serving_etb: number;
  min_total_etb: number;
  max_total_etb: number;
  min_per_serving_etb: number;
  max_per_serving_etb: number;
  range_kind: 'range' | 'single_point';
}

export interface RecipeCalculation {
  servings: number;
  final_weight_g: number;
  serving_grams: number;
  total: NutrientValues;
  per_serving: NutrientValues;
  summary: RecipeNutritionSummary;
  lines: RecipeLineBreakdown[];
  price: RecipePrice | null;
}

export interface CalculatedFood {
  id: string;
  name: string;
  food_type: FoodType;
  is_active: boolean;
  is_recipe: boolean;
  is_planner_eligible: boolean;
  per_100g: NutrientValues;
  recipe: RecipeCalculation | null;
  allergens: string[];
  verified_tags: string[];
  color_tags: string[];
  source_trace: SourceTraceEntry[];
}

export interface CatalogCalculation {
  region: string | null;
  /** Ids in dependency-safe order: ingredients, then foods, then dishes. */
  order: string[];
  items: Record<string, CalculatedFood>;
}

export interface CalculateOptions {
  region?: string | null;
}

function emptyMacroValues(): MacroValues {
  return {
    calories_kcal: null,
    protein_g: null,
    carbs_g: null,
    fat_g: null,
    fiber_g: null,
    sugar_g: null,
    saturated_fat_g: null,
    trans_fat_g: null,
    cholesterol_mg: null,
  };
}

function emptyMicroValues(): MicroValues {
  return {
    sodium_mg: null,
    potassium_mg: null,
    calcium_mg: null,
    iron_mg: null,
    magnesium_mg: null,
    zinc_mg: null,
    phosphorus_mg: null,
    vitamin_a_mcg: null,
    vitamin_c_mg: null,
    vitamin_d_iu: null,
    vitamin_b12_mcg: null,
    folate_mcg: null,
  };
}

function normalizeAllergen(value: string): string {
  return value.trim().toLowerCase();
}

function normalizeTag(value: string): string {
  return value.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function assertFiniteNumber(
  value: unknown,
  label: string,
  path: string[],
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new NutritionCalculationError(
      'INVALID_NUTRIENT',
      `${label} must be a finite number`,
      path,
    );
  }
  if (value < 0) {
    throw new NutritionCalculationError(
      'INVALID_NUTRIENT',
      `${label} cannot be negative`,
      path,
    );
  }
  return value;
}

function requireSource(
  source: NutrientSource | null | undefined,
  group: 'macros' | 'micros',
  food: FoodDefinition,
  path: string[],
): NutrientSource {
  if (!source || typeof source.name !== 'string' || !source.name.trim()) {
    throw new NutritionCalculationError(
      'MISSING_SOURCE',
      `Missing named ${group} source for "${food.name}"`,
      path,
    );
  }
  return {
    name: source.name.trim(),
    ref: source.ref ?? null,
    date: source.date ?? null,
  };
}

function dedupeSources(entries: SourceTraceEntry[]): SourceTraceEntry[] {
  const seen = new Set<string>();
  const out: SourceTraceEntry[] = [];
  for (const entry of entries) {
    const key = [
      entry.food_id,
      entry.nutrient_group,
      entry.source.name,
      entry.source.ref ?? '',
      entry.source.date ?? '',
    ].join('|');
    if (!seen.has(key)) {
      seen.add(key);
      out.push(entry);
    }
  }
  return out;
}

function normalizeRegion(region: string | null | undefined): string | null {
  const trimmed = String(region ?? '').trim();
  return trimmed ? trimmed : null;
}

function foodLabel(food: FoodDefinition): string {
  return `${food.name} [${food.id}]`;
}

interface DirectNutrients {
  per100g: NutrientValues;
  sourceTrace: SourceTraceEntry[];
  allergens: string[];
  verifiedTags: string[];
  colorTags: string[];
}

interface Outcome {
  result: CalculatedFood;
  /** Whole-recipe ingredient cost for this food when a region was supplied. */
  totalCostEtb: number | null;
  totalCostMinEtb: number | null;
  totalCostMaxEtb: number | null;
  recipeFinalWeightG: number | null;
}

const VALID_FOOD_TYPES: readonly FoodType[] = [
  'ingredient',
  'prepared_food',
  'dish',
];

const VALID_WEIGHT_BASES: readonly WeightBasis[] = [
  'edible',
  'as_bought',
  'raw',
  'cooked',
];

class CatalogCalculator {
  private readonly cache = new Map<string, Outcome>();
  private readonly stack: string[] = [];
  private readonly foodsById = new Map<string, FoodDefinition>();

  constructor(
    foods: FoodDefinition[],
    private readonly region: string | null,
  ) {
    for (const food of foods) {
      this.foodsById.set(food.id, food);
    }
  }

  resolve(id: string, parentPath: string[]): Outcome {
    const cached = this.cache.get(id);
    if (cached) return cached;

    const food = this.foodsById.get(id);
    if (!food) {
      throw new NutritionCalculationError(
        'INVALID_REFERENCE',
        `Unknown food reference "${id}"`,
        [...parentPath, id],
      );
    }

    if (this.stack.includes(id)) {
      const start = this.stack.indexOf(id);
      const cycleIds = [...this.stack.slice(start), id];
      const names = cycleIds.map((cycleId) => {
        const item = this.foodsById.get(cycleId);
        return item ? foodLabel(item) : cycleId;
      });
      throw new NutritionCalculationError(
        'CYCLE_DETECTED',
        `Recipe cycle detected: ${names.join(' -> ')}`,
        parentPath,
      );
    }

    this.validateDefinition(food, parentPath);
    this.stack.push(id);
    try {
      const outcome = food.recipe
        ? this.calculateRecipeFood(food, parentPath)
        : this.calculateDirectFood(food, parentPath);
      this.cache.set(id, outcome);
      return outcome;
    } finally {
      this.stack.pop();
    }
  }

  private validateDefinition(food: FoodDefinition, path: string[]): void {
    if (!food.id || !String(food.id).trim() || !food.name || !String(food.name).trim()) {
      throw new NutritionCalculationError(
        'INVALID_INPUT',
        'Food must have a non-empty id and name',
        path,
      );
    }
    if (!VALID_FOOD_TYPES.includes(food.food_type)) {
      throw new NutritionCalculationError(
        'INVALID_INPUT',
        `Unsupported food_type "${String(food.food_type)}" for "${food.name}"`,
        path,
      );
    }
    if (typeof food.is_active !== 'boolean') {
      throw new NutritionCalculationError(
        'INVALID_INPUT',
        `is_active must be a boolean for "${food.name}"`,
        path,
      );
    }
    if (food.food_type === 'ingredient' && (food.recipe || food.is_recipe)) {
      throw new NutritionCalculationError(
        'INVALID_INPUT',
        `Ingredient "${food.name}" cannot have a recipe`,
        path,
      );
    }
    if (food.recipe && food.is_recipe !== true) {
      throw new NutritionCalculationError(
        'INVALID_INPUT',
        `Food "${food.name}" has a recipe but is_recipe is not true`,
        path,
      );
    }
    if (food.food_type === 'dish' && (!food.recipe || food.is_recipe !== true)) {
      throw new NutritionCalculationError(
        'INVALID_INPUT',
        `Dish "${food.name}" must be a recipe with is_recipe=true`,
        path,
      );
    }
  }

  private calculateDirectFood(food: FoodDefinition, parentPath: string[]): Outcome {
    const path = [...parentPath, foodLabel(food)];
    const direct = this.readDirectNutrients(food, path);
    const result: CalculatedFood = {
      id: food.id,
      name: food.name,
      food_type: food.food_type,
      is_active: food.is_active,
      is_recipe: food.is_recipe === true,
      is_planner_eligible: this.isPlannerEligible(food),
      per_100g: direct.per100g,
      recipe: null,
      allergens: direct.allergens,
      verified_tags: direct.verifiedTags,
      color_tags: direct.colorTags,
      source_trace: direct.sourceTrace,
    };
    return {
      result,
      totalCostEtb: null,
      totalCostMinEtb: null,
      totalCostMaxEtb: null,
      recipeFinalWeightG: null,
    };
  }

  private readDirectNutrients(food: FoodDefinition, path: string[]): DirectNutrients {
    const rawMacros = food.macros_per_100g;
    if (!rawMacros) {
      throw new NutritionCalculationError(
        'MISSING_NUTRIENT_DATA',
        `Missing per-100-g macronutrients for "${food.name}"`,
        path,
      );
    }

    const sourceTrace: SourceTraceEntry[] = [];
    const macrosSource = requireSource(food.sources?.macros, 'macros', food, path);
    const macros = emptyMacroValues();

    for (const key of CORE_MACRO_KEYS) {
      const value = rawMacros[key];
      if (value === null || value === undefined) {
        throw new NutritionCalculationError(
          'MISSING_REQUIRED_NUTRIENT',
          `Missing required nutrient "${key}" for "${food.name}"`,
          path,
        );
      }
      macros[key] = assertFiniteNumber(value, `${key} for "${food.name}"`, path);
    }
    for (const key of OPTIONAL_MACRO_KEYS) {
      const value = rawMacros[key];
      macros[key] =
        value === null || value === undefined
          ? null
          : assertFiniteNumber(value, `${key} for "${food.name}"`, path);
    }
    sourceTrace.push({
      food_id: food.id,
      food_name: food.name,
      nutrient_group: 'macros',
      source: macrosSource,
    });

    const micros = emptyMicroValues();
    const rawMicros = food.micros_per_100g;
    let hasMicroValue = false;
    if (rawMicros) {
      for (const key of MICRO_KEYS) {
        const value = rawMicros[key];
        if (value === null || value === undefined) {
          micros[key] = null;
        } else {
          micros[key] = assertFiniteNumber(value, `${key} for "${food.name}"`, path);
          hasMicroValue = true;
        }
      }
    }
    if (hasMicroValue) {
      const microsSource = requireSource(food.sources?.micros, 'micros', food, path);
      sourceTrace.push({
        food_id: food.id,
        food_name: food.name,
        nutrient_group: 'micros',
        source: microsSource,
      });
    }

    const allergens = this.readStringList(food.allergens, 'allergens', food, path)
      .map(normalizeAllergen)
      .filter(Boolean);
    const tags = this.readStringList(food.tags, 'tags', food, path).map(normalizeTag);
    const verifiedTags = this.readStringList(
      food.verified_tags,
      'verified_tags',
      food,
      path,
    )
      .map(normalizeTag)
      .filter(Boolean);

    return {
      per100g: { macros, micros },
      sourceTrace,
      allergens: [...new Set(allergens)].sort(),
      verifiedTags: [...new Set(verifiedTags)].sort(),
      colorTags: [...new Set(tags.filter((tag) => tag.startsWith('color_')))].sort(),
    };
  }

  private readStringList(
    values: string[] | undefined,
    field: string,
    food: FoodDefinition,
    path: string[],
  ): string[] {
    if (values === undefined || values === null) return [];
    if (!Array.isArray(values)) {
      throw new NutritionCalculationError(
        'INVALID_INPUT',
        `${field} must be an array for "${food.name}"`,
        path,
      );
    }
    for (const value of values) {
      if (typeof value !== 'string') {
        throw new NutritionCalculationError(
          'INVALID_INPUT',
          `${field} must contain strings for "${food.name}"`,
          path,
        );
      }
    }
    return values;
  }

  private isPlannerEligible(food: FoodDefinition): boolean {
    if (food.is_active !== true) return false;
    if (food.food_type === 'ingredient') return false;
    if (food.food_type === 'dish' && !food.recipe) return false;
    return true;
  }

  private resolveAsBoughtRatio(food: FoodDefinition, path: string[]): number {
    const portions = food.portions ?? [];
    const edible = portions.filter((portion) => portion.portion_type === 'edible');
    const asBought = portions.filter((portion) => portion.portion_type === 'as_bought');

    if (edible.length === 0 || asBought.length === 0) {
      throw new NutritionCalculationError(
        'MISSING_PORTION',
        `Pricing "${food.name}" requires both an edible and an as_bought portion`,
        path,
      );
    }

    let ediblePortion: PortionInput | undefined;
    let asBoughtPortion: PortionInput | undefined;

    const pairedKeys = new Set(
      edible
        .map((portion) => portion.pair_key)
        .filter((key): key is string => Boolean(key)),
    );
    for (const key of pairedKeys) {
      const e = edible.find((portion) => portion.pair_key === key);
      const b = asBought.find((portion) => portion.pair_key === key);
      if (e && b) {
        ediblePortion = e;
        asBoughtPortion = b;
        break;
      }
    }

    if (!ediblePortion || !asBoughtPortion) {
      if (edible.length === 1 && asBought.length === 1) {
        ediblePortion = edible[0];
        asBoughtPortion = asBought[0];
      } else {
        throw new NutritionCalculationError(
          'INVALID_INPUT',
          `Ambiguous edible/as_bought portions for "${food.name}"`,
          path,
        );
      }
    }

    const edibleGrams = assertFiniteNumber(
      ediblePortion.grams_equivalent,
      `edible portion grams for "${food.name}"`,
      path,
    );
    const asBoughtGrams = assertFiniteNumber(
      asBoughtPortion.grams_equivalent,
      `as_bought portion grams for "${food.name}"`,
      path,
    );
    if (edibleGrams <= 0 || asBoughtGrams <= 0) {
      throw new NutritionCalculationError(
        'INVALID_INPUT',
        `Portion grams must be positive for "${food.name}"`,
        path,
      );
    }
    return asBoughtGrams / edibleGrams;
  }

  private resolvePricePerKg(
    food: FoodDefinition,
    region: string,
    path: string[],
  ): { avg: number; min: number; max: number } {
    const wanted = region.trim().toLowerCase();
    const row = (food.prices ?? []).find(
      (price) => String(price.region ?? '').trim().toLowerCase() === wanted,
    );
    if (!row || row.avg_price_per_kg === null || row.avg_price_per_kg === undefined) {
      throw new NutritionCalculationError(
        'MISSING_PRICE',
        `Missing price per kg for "${food.name}" in region "${region}"`,
        path,
      );
    }
    const avg = assertFiniteNumber(
      row.avg_price_per_kg,
      `average price per kg for "${food.name}"`,
      path,
    );
    const rawMin =
      row.min_price_per_kg === null || row.min_price_per_kg === undefined
        ? avg
        : assertFiniteNumber(
            row.min_price_per_kg,
            `minimum price per kg for "${food.name}"`,
            path,
          );
    const rawMax =
      row.max_price_per_kg === null || row.max_price_per_kg === undefined
        ? avg
        : assertFiniteNumber(
            row.max_price_per_kg,
            `maximum price per kg for "${food.name}"`,
            path,
          );
    if (rawMin <= 0 || rawMax <= 0 || rawMin > rawMax) {
      throw new NutritionCalculationError(
        'INVALID_INPUT',
        `Invalid price range for "${food.name}"`,
        path,
      );
    }
    return {
      avg,
      min: Math.min(rawMin, rawMax, avg),
      max: Math.max(rawMin, rawMax, avg),
    };
  }

  private priceLeafLine(
    food: FoodDefinition,
    grams: number,
    basis: WeightBasis,
    region: string,
    path: string[],
  ): {
    purchasedGrams: number;
    priceEtb: number;
    priceMinEtb: number;
    priceMaxEtb: number;
  } {
    const pricePerKg = this.resolvePricePerKg(food, region, path);
    let purchasedGrams: number;

    if (basis === 'as_bought') {
      purchasedGrams = grams;
    } else {
      const ratio = this.resolveAsBoughtRatio(food, path);
      let rawEdibleGrams = grams;
      if (basis === 'cooked') {
        const yieldFactor = food.cooked_yield_factor;
        if (
          yieldFactor === null ||
          yieldFactor === undefined ||
          !Number.isFinite(yieldFactor) ||
          yieldFactor <= 0
        ) {
          throw new NutritionCalculationError(
            'MISSING_YIELD',
            `Missing measured cooked yield factor for "${food.name}"`,
            path,
          );
        }
        if (
          typeof food.cooked_yield_source !== 'string' ||
          !food.cooked_yield_source.trim()
        ) {
          throw new NutritionCalculationError(
            'MISSING_SOURCE',
            `Missing cooked yield source for "${food.name}"`,
            path,
          );
        }
        rawEdibleGrams = grams / yieldFactor;
      }
      purchasedGrams = rawEdibleGrams * ratio;
    }

    return {
      purchasedGrams,
      priceEtb: (pricePerKg.avg * purchasedGrams) / 1000,
      priceMinEtb: (pricePerKg.min * purchasedGrams) / 1000,
      priceMaxEtb: (pricePerKg.max * purchasedGrams) / 1000,
    };
  }

  private calculateRecipeFood(food: FoodDefinition, parentPath: string[]): Outcome {
    const path = [...parentPath, foodLabel(food)];
    const recipe = food.recipe!;

    if (
      typeof recipe.servings !== 'number' ||
      !Number.isFinite(recipe.servings) ||
      recipe.servings <= 0
    ) {
      throw new NutritionCalculationError(
        'INVALID_INPUT',
        `Recipe servings must be a positive number for "${food.name}"`,
        path,
      );
    }
    const finalWeight = recipe.final_weight_g;
    if (
      typeof finalWeight !== 'number' ||
      !Number.isFinite(finalWeight) ||
      finalWeight <= 0
    ) {
      throw new NutritionCalculationError(
        'MISSING_FINAL_WEIGHT',
        `Missing weighed final weight for "${food.name}"`,
        path,
      );
    }
    if (!Array.isArray(recipe.ingredients) || recipe.ingredients.length === 0) {
      throw new NutritionCalculationError(
        'EMPTY_RECIPE',
        `Recipe "${food.name}" has no ingredients`,
        path,
      );
    }

    const macroLists = Object.fromEntries(
      MACRO_KEYS.map((key) => [key, [] as (number | null)[]]),
    ) as Record<MacroKey, (number | null)[]>;
    const microLists = Object.fromEntries(
      MICRO_KEYS.map((key) => [key, [] as (number | null)[]]),
    ) as Record<MicroKey, (number | null)[]>;

    const lines: RecipeLineBreakdown[] = [];
    const allergens = new Set<string>();
    const verifiedSets: Set<string>[] = [];
    const colorTags = new Set<string>();
    const sourceTrace: SourceTraceEntry[] = [];
    let totalCost = 0;
    let totalCostMin = 0;
    let totalCostMax = 0;

    recipe.ingredients.forEach((line, index) => {
      const linePath = [...path, `ingredient[${index}]`];
      if (!line || typeof line.ref !== 'string' || !line.ref.trim()) {
        throw new NutritionCalculationError(
          'INVALID_INPUT',
          `Recipe ingredient ${index} is missing a ref for "${food.name}"`,
          linePath,
        );
      }
      if (
        typeof line.grams_equivalent !== 'number' ||
        !Number.isFinite(line.grams_equivalent) ||
        line.grams_equivalent <= 0
      ) {
        throw new NutritionCalculationError(
          'INVALID_INPUT',
          `grams_equivalent must be a positive number for ingredient "${line.ref}"`,
          linePath,
        );
      }
      if (
        typeof line.quantity !== 'number' ||
        !Number.isFinite(line.quantity) ||
        line.quantity <= 0
      ) {
        throw new NutritionCalculationError(
          'INVALID_INPUT',
          `quantity must be a positive number for ingredient "${line.ref}"`,
          linePath,
        );
      }
      if (typeof line.unit !== 'string' || !line.unit.trim()) {
        throw new NutritionCalculationError(
          'INVALID_INPUT',
          `unit is required for ingredient "${line.ref}"`,
          linePath,
        );
      }
      const basis: WeightBasis = line.weight_basis ?? 'edible';
      if (!VALID_WEIGHT_BASES.includes(basis)) {
        throw new NutritionCalculationError(
          'INVALID_INPUT',
          `Unsupported weight_basis "${String(basis)}" for ingredient "${line.ref}"`,
          linePath,
        );
      }

      const referenced = this.resolve(line.ref, path);
      const lineNutrients = scaleNutrients(
        referenced.result.per_100g,
        line.grams_equivalent / 100,
      );
      for (const key of MACRO_KEYS) {
        macroLists[key].push(lineNutrients.macros[key]);
      }
      for (const key of MICRO_KEYS) {
        microLists[key].push(lineNutrients.micros[key]);
      }

      let purchasedGrams: number | null = null;
      let linePriceEtb: number | null = null;
      let linePriceMinEtb: number | null = null;
      let linePriceMaxEtb: number | null = null;
      if (this.region) {
        if (referenced.result.recipe && referenced.recipeFinalWeightG !== null) {
          if (
            referenced.totalCostEtb === null ||
            referenced.totalCostMinEtb === null ||
            referenced.totalCostMaxEtb === null
          ) {
            throw new NutritionCalculationError(
              'MISSING_PRICE',
              `Missing calculated cost for nested recipe "${referenced.result.name}"`,
              linePath,
            );
          }
          linePriceEtb =
            (referenced.totalCostEtb * line.grams_equivalent) /
            referenced.recipeFinalWeightG;
          linePriceMinEtb =
            (referenced.totalCostMinEtb * line.grams_equivalent) /
            referenced.recipeFinalWeightG;
          linePriceMaxEtb =
            (referenced.totalCostMaxEtb * line.grams_equivalent) /
            referenced.recipeFinalWeightG;
        } else {
          const referencedFood = this.foodsById.get(line.ref)!;
          const priced = this.priceLeafLine(
            referencedFood,
            line.grams_equivalent,
            basis,
            this.region,
            linePath,
          );
          purchasedGrams = priced.purchasedGrams;
          linePriceEtb = priced.priceEtb;
          linePriceMinEtb = priced.priceMinEtb;
          linePriceMaxEtb = priced.priceMaxEtb;
        }
        totalCost += linePriceEtb;
        totalCostMin += linePriceMinEtb;
        totalCostMax += linePriceMaxEtb;
      }

      lines.push({
        ref: line.ref,
        name: referenced.result.name,
        quantity: line.quantity,
        unit: line.unit,
        grams_equivalent: line.grams_equivalent,
        weight_basis: basis,
        role: line.role ?? null,
        nutrients: lineNutrients,
        purchased_grams: purchasedGrams,
        price_etb: linePriceEtb,
        price_min_etb: linePriceMinEtb,
        price_max_etb: linePriceMaxEtb,
      });

      for (const allergen of referenced.result.allergens) allergens.add(allergen);
      verifiedSets.push(new Set(referenced.result.verified_tags));
      for (const tag of referenced.result.color_tags) colorTags.add(tag);
      sourceTrace.push(...referenced.result.source_trace);
    });

    for (const tag of this.readStringList(food.tags, 'tags', food, path)) {
      const normalized = normalizeTag(tag);
      if (normalized.startsWith('color_')) colorTags.add(normalized);
    }

    const totalMacros = emptyMacroValues();
    for (const key of CORE_MACRO_KEYS) {
      totalMacros[key] = sumRequired(macroLists[key], key, food.name, path);
    }
    for (const key of OPTIONAL_MACRO_KEYS) {
      totalMacros[key] = sumNullable(macroLists[key]);
    }
    const totalMicros = emptyMicroValues();
    for (const key of MICRO_KEYS) {
      totalMicros[key] = sumNullable(microLists[key]);
    }
    const total: NutrientValues = { macros: totalMacros, micros: totalMicros };
    const per100g = scaleNutrients(total, 100 / finalWeight);
    const perServing = scaleNutrients(total, 1 / recipe.servings);

    const verifiedTags = [...(verifiedSets[0] ?? new Set<string>())]
      .filter((tag) => verifiedSets.every((set) => set.has(tag)))
      .sort();

    const summary: RecipeNutritionSummary = {
      calories_kcal: perServing.macros.calories_kcal as number,
      protein_g: perServing.macros.protein_g as number,
      carbs_g: perServing.macros.carbs_g as number,
      fat_g: perServing.macros.fat_g as number,
      fiber_g: perServing.macros.fiber_g,
      sugar_g: perServing.macros.sugar_g,
      sodium_mg: perServing.micros.sodium_mg,
    };

    const result: CalculatedFood = {
      id: food.id,
      name: food.name,
      food_type: food.food_type,
      is_active: food.is_active,
      is_recipe: true,
      is_planner_eligible: this.isPlannerEligible(food),
      per_100g: per100g,
      recipe: {
        servings: recipe.servings,
        final_weight_g: finalWeight,
        serving_grams: finalWeight / recipe.servings,
        total,
        per_serving: perServing,
        summary,
        lines,
        price: this.region
          ? {
              region: this.region,
              total_etb: totalCost,
              per_serving_etb: totalCost / recipe.servings,
              min_total_etb: totalCostMin,
              max_total_etb: totalCostMax,
              min_per_serving_etb: totalCostMin / recipe.servings,
              max_per_serving_etb: totalCostMax / recipe.servings,
              range_kind:
                Math.abs(totalCostMax - totalCostMin) > 1e-9
                  ? 'range'
                  : 'single_point',
            }
          : null,
      },
      allergens: [...allergens].sort(),
      verified_tags: verifiedTags,
      color_tags: [...colorTags].sort(),
      source_trace: dedupeSources(sourceTrace),
    };

    return {
      result,
      totalCostEtb: this.region ? totalCost : null,
      totalCostMinEtb: this.region ? totalCostMin : null,
      totalCostMaxEtb: this.region ? totalCostMax : null,
      recipeFinalWeightG: finalWeight,
    };
  }
}

function scaleNutrients(values: NutrientValues, factor: number): NutrientValues {
  const macros = emptyMacroValues();
  for (const key of MACRO_KEYS) {
    const value = values.macros[key];
    macros[key] = value === null || value === undefined ? null : value * factor;
  }
  const micros = emptyMicroValues();
  for (const key of MICRO_KEYS) {
    const value = values.micros[key];
    micros[key] = value === null || value === undefined ? null : value * factor;
  }
  return { macros, micros };
}

function sumNullable(values: (number | null)[]): number | null {
  if (values.length === 0) return null;
  let total = 0;
  for (const value of values) {
    if (value === null || value === undefined) return null;
    total += value;
  }
  return total;
}

function sumRequired(
  values: (number | null)[],
  key: MacroKey,
  foodName: string,
  path: string[],
): number {
  const total = sumNullable(values);
  if (total === null) {
    throw new NutritionCalculationError(
      'MISSING_REQUIRED_NUTRIENT',
      `Missing required nutrient "${key}" in recipe "${foodName}"`,
      path,
    );
  }
  return total;
}

interface CatalogGraph {
  foodsById: Map<string, FoodDefinition>;
  order: string[];
  reverse: Map<string, string[]>;
}

function buildCatalogGraph(foods: FoodDefinition[]): CatalogGraph {
  if (!Array.isArray(foods)) {
    throw new NutritionCalculationError('INVALID_INPUT', 'foods must be an array');
  }
  const foodsById = new Map<string, FoodDefinition>();
  for (const food of foods) {
    if (!food || typeof food.id !== 'string' || !food.id.trim()) {
      throw new NutritionCalculationError('INVALID_INPUT', 'Every food must have an id');
    }
    if (foodsById.has(food.id)) {
      throw new NutritionCalculationError(
        'INVALID_INPUT',
        `Duplicate food id "${food.id}"`,
      );
    }
    foodsById.set(food.id, food);
  }

  const rank = (foodType: FoodType): number => {
    if (foodType === 'ingredient') return 0;
    if (foodType === 'prepared_food') return 1;
    if (foodType === 'dish') return 2;
    return 3;
  };

  const deps = new Map<string, string[]>();
  for (const food of foods) {
    const refs: string[] = [];
    const ingredients = Array.isArray(food.recipe?.ingredients)
      ? food.recipe!.ingredients
      : [];
    for (const line of ingredients) {
      if (line && typeof line.ref === 'string' && line.ref.trim()) {
        if (!foodsById.has(line.ref)) {
          throw new NutritionCalculationError(
            'INVALID_REFERENCE',
            `Unknown food reference "${line.ref}" in "${food.name}"`,
            [foodLabel(food), line.ref],
          );
        }
        if (!refs.includes(line.ref)) refs.push(line.ref);
      }
    }
    refs.sort((a, b) => {
      const fa = foodsById.get(a)!;
      const fb = foodsById.get(b)!;
      return rank(fa.food_type) - rank(fb.food_type) || a.localeCompare(b);
    });
    deps.set(food.id, refs);
  }

  const sortedFoods = [...foods].sort((a, b) => {
    return (
      rank(a.food_type) - rank(b.food_type) ||
      a.id.localeCompare(b.id)
    );
  });

  const state = new Map<string, 0 | 1 | 2>();
  const stack: string[] = [];
  const order: string[] = [];

  const visit = (id: string): void => {
    const current = state.get(id) ?? 0;
    if (current === 2) return;
    if (current === 1) {
      const start = stack.indexOf(id);
      const cycleIds = [...stack.slice(start), id];
      const names = cycleIds.map((cycleId) => {
        const food = foodsById.get(cycleId);
        return food ? foodLabel(food) : cycleId;
      });
      throw new NutritionCalculationError(
        'CYCLE_DETECTED',
        `Recipe cycle detected: ${names.join(' -> ')}`,
      );
    }
    state.set(id, 1);
    stack.push(id);
    for (const dep of deps.get(id) ?? []) visit(dep);
    stack.pop();
    state.set(id, 2);
    order.push(id);
  };

  for (const food of sortedFoods) visit(food.id);

  const reverse = new Map<string, string[]>();
  for (const [id, refs] of deps) {
    for (const ref of refs) {
      const consumers = reverse.get(ref) ?? [];
      if (!consumers.includes(id)) consumers.push(id);
      reverse.set(ref, consumers);
    }
  }

  return { foodsById, order, reverse };
}

/**
 * Calculate the whole catalog in dependency order (ingredients, prepared
 * foods, dishes). Throws on cycles, missing references, missing required
 * nutrients, missing sources and (when a region is supplied) missing prices.
 */
export function calculateCatalog(
  input: CatalogInput,
  options: CalculateOptions = {},
): CatalogCalculation {
  if (!input || !Array.isArray(input.foods)) {
    throw new NutritionCalculationError('INVALID_INPUT', 'Catalog must contain foods[]');
  }
  const region = normalizeRegion(options.region ?? input.region);
  const graph = buildCatalogGraph(input.foods);
  const calculator = new CatalogCalculator(input.foods, region);
  const items: Record<string, CalculatedFood> = {};
  for (const id of graph.order) {
    items[id] = calculator.resolve(id, []).result;
  }
  return { region, order: graph.order, items };
}

/**
 * Recalculate one food and every food/dish that directly or indirectly uses
 * it, in dependency-safe order. Used when an ingredient value changes.
 */
export function recalculateFrom(
  input: CatalogInput,
  changedId: string,
  options: CalculateOptions = {},
): CatalogCalculation {
  if (!input || !Array.isArray(input.foods)) {
    throw new NutritionCalculationError('INVALID_INPUT', 'Catalog must contain foods[]');
  }
  const graph = buildCatalogGraph(input.foods);
  if (!graph.foodsById.has(changedId)) {
    throw new NutritionCalculationError(
      'INVALID_REFERENCE',
      `Unknown food id "${changedId}"`,
    );
  }
  const region = normalizeRegion(options.region ?? input.region);
  const affected = new Set<string>([changedId]);
  const queue = [changedId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const consumer of graph.reverse.get(current) ?? []) {
      if (!affected.has(consumer)) {
        affected.add(consumer);
        queue.push(consumer);
      }
    }
  }

  const subsetOrder = graph.order.filter((id) => affected.has(id));
  const calculator = new CatalogCalculator(input.foods, region);
  const items: Record<string, CalculatedFood> = {};
  for (const id of subsetOrder) {
    items[id] = calculator.resolve(id, []).result;
  }
  return { region, order: subsetOrder, items };
}

/** Ids of recipes that directly or indirectly depend on the given food. */
export function findDependentFoodIds(input: CatalogInput, foodId: string): string[] {
  const graph = buildCatalogGraph(input.foods);
  if (!graph.foodsById.has(foodId)) {
    throw new NutritionCalculationError(
      'INVALID_REFERENCE',
      `Unknown food id "${foodId}"`,
    );
  }
  const affected = new Set<string>();
  const queue = [foodId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const consumer of graph.reverse.get(current) ?? []) {
      if (!affected.has(consumer)) {
        affected.add(consumer);
        queue.push(consumer);
      }
    }
  }
  return graph.order.filter((id) => affected.has(id));
}

/** Active foods/dishes only; ingredients and inactive (unapproved) dishes excluded. */
export function getPlannerCandidates(calculation: CatalogCalculation): CalculatedFood[] {
  return calculation.order
    .map((id) => calculation.items[id])
    .filter((item) => item.is_planner_eligible);
}
