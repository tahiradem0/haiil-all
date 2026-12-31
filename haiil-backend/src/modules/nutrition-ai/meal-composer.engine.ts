// Deterministic, database-fed meal composer.
//
// The composer is deliberately pure: the service loads active menu records,
// the existing recipe engine calculates nutrients and ingredient cost, and
// this module selects a main prepared food first, then only adds simple foods
// that measurably improve the meal. It never invents nutrients or prices.
//
// Hard rules (all candidates):
//   - active, menu-classified records only
//   - meal-period suitability, allergies, verified restrictions
//   - dislikes / explicit avoid list
//   - preparation limitations when cooking requirement is known/unknown
//   - optional numeric budget is checked against the whole meal cost range

import { buildMealPlate, type MealPlate } from './meal-plate';
import {
  MACRO_KEYS,
  MICRO_KEYS,
  type CalculatedFood,
  type CatalogCalculation,
  type FoodDefinition,
  type MacroKey,
  type MacroValues,
  type MicroKey,
  type MicroValues,
  type NutrientValues,
  type RecipePrice,
} from './recipe-nutrition.engine';

export type MealPeriod = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type ItemRole = 'main' | 'addon' | 'drink';
export type BudgetStatus =
  | 'within'
  | 'at_risk'
  | 'over'
  | 'not_evaluated'
  | 'cost_unknown';
export type NutritionStatus =
  | 'good_fit'
  | 'needs_adjustment'
  | 'off_target'
  | 'insufficient_data';

export interface MealTarget {
  calories: number;
  protein: number;
  carbs?: number | null;
  fat?: number | null;
  fiber?: number | null;
}

export interface MealProfileRules {
  allergies?: string[];
  restrictions?: string[];
  disliked_foods?: string[];
  dislikedFoodIds?: string[];
  avoidFoodIds?: string[];
  preferredFoodIds?: string[];
  likedFoodIds?: string[];
  dailyBudgetTier?: string | null;
  prep_limitations?: string[];
}

export interface MealBudgetInput {
  mealBudgetEtb?: number | null;
  tier?: string | null;
}

export interface ComposeMealRequest {
  mealPeriod: MealPeriod;
  target: MealTarget;
  budget?: MealBudgetInput;
  profile?: MealProfileRules;
  date?: Date | string | null;
  maxSuggestions?: number;
  maxAddons?: number;
  optimizePortions?: boolean;
  excludeMainIds?: string[];
  /** When present, only these main food ids may anchor a composed meal. */
  onlyMainIds?: string[];
  /**
   * Optional weekly usage counts keyed by food id. Used as a small soft
   * preference against repeatedly choosing the same add-on; never excludes a
   * food or changes nutrition/cost values.
   */
  usageCounts?: Record<string, number> | null;
}

export interface ComposerCatalog {
  foods: FoodDefinition[];
  calculation: CatalogCalculation;
  region: string | null;
}

export interface CostRange {
  region: string | null;
  minEtb: number | null;
  maxEtb: number | null;
  known: boolean;
  rangeKind: 'range' | 'single_point' | 'unknown';
  missingItems: string[];
}

export interface ComposedMealItem {
  role: ItemRole;
  foodId: string;
  name: string;
  nameAm: string | null;
  imageUrl: string | null;
  category: string | null;
  menuRole: string | null;
  drinkable: boolean;
  portionName: string;
  portionGrams: number;
  servings: number;
  adjusted: boolean;
  nutrients: NutrientValues;
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  fiber: number | null;
  cost: CostRange;
  allergens: string[];
}

export interface ComposedNutrition {
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  fiber: number | null;
  macros: MacroValues;
  micros: MicroValues;
  complete: boolean;
  missing: string[];
}

export interface NutritionalSuitability {
  status: NutritionStatus;
  label: string;
  score: number;
  notes: string[];
}

export interface ComposedMealSuggestion {
  id: string;
  mealPeriod: MealPeriod;
  name: string;
  main: ComposedMealItem;
  addons: ComposedMealItem[];
  items: ComposedMealItem[];
  /** One plate containing the main dish, add-ons and any drink. */
  plate: MealPlate;
  totalGrams: number;
  nutrition: ComposedNutrition;
  cost: CostRange;
  budget: {
    mealBudgetEtb: number | null;
    tier: string | null;
    status: BudgetStatus;
    note: string;
  };
  nutritionalSuitability: NutritionalSuitability;
  reason: string;
  allergens: string[];
  dataQuality: {
    prices: 'complete' | 'missing';
    nutrition: 'complete' | 'partial';
    notes: string[];
  };
  selection: {
    mainFoodId: string;
    targetCalories: number;
    targetProtein: number;
    calorieCoverage: number | null;
    proteinCoverage: number | null;
  };
}

export interface ComposeMealResult {
  mealPeriod: MealPeriod;
  region: string | null;
  suggestions: ComposedMealSuggestion[];
  meta: {
    activeMainCount: number;
    eligibleMainCount: number;
    eligibleAddonCount: number;
    returned: number;
  };
}

interface WorkingItem {
  role: ItemRole;
  food: FoodDefinition;
  calc: CalculatedFood;
  factor: number;
  grams: number;
  portionName: string;
  nutrients: NutrientValues;
  cost: CostRange;
  categoryKey: string;
  adjusted: boolean;
}

interface BuiltMeal {
  main: WorkingItem;
  addons: WorkingItem[];
  items: WorkingItem[];
  nutrition: ComposedNutrition;
  cost: CostRange;
  score: number;
  gapScore: number;
}

const EPSILON = 1e-9;
// The main stays the centre of the plate: no half-serving mains and no
// doubled add-ons. Portion optimisation still covers realistic appetites.
const STANDARD_FACTORS = [1, 0.75, 1.25, 1.5, 2];
const ADDON_FACTORS = [1, 0.5, 1.5];

const LOWER = (value: unknown) => String(value ?? '').trim().toLowerCase();
const TOKEN = (value: unknown) =>
  LOWER(value)
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
const round = (value: number, digits = 2) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

export function normalizeMealPeriod(value: unknown): MealPeriod {
  const v = LOWER(value);
  if (v.includes('breakfast') || v.includes('suhoor')) return 'breakfast';
  if (v.includes('snack') || v.includes('supper')) return 'snack';
  if (v.includes('lunch')) return 'lunch';
  return 'dinner';
}

function emptyMacros(): MacroValues {
  return Object.fromEntries(MACRO_KEYS.map((key) => [key, null])) as MacroValues;
}

function emptyMicros(): MicroValues {
  return Object.fromEntries(MICRO_KEYS.map((key) => [key, null])) as MicroValues;
}

function emptyNutrients(): NutrientValues {
  return { macros: emptyMacros(), micros: emptyMicros() };
}

function scaleNutrients(values: NutrientValues, factor: number): NutrientValues {
  const macros = emptyMacros();
  for (const key of MACRO_KEYS) {
    const value = values.macros[key];
    macros[key] = value === null || value === undefined ? null : value * factor;
  }
  const micros = emptyMicros();
  for (const key of MICRO_KEYS) {
    const value = values.micros[key];
    micros[key] = value === null || value === undefined ? null : value * factor;
  }
  return { macros, micros };
}

function addNullable(values: (number | null)[]): number | null {
  let total = 0;
  for (const value of values) {
    if (value === null || value === undefined || !Number.isFinite(value)) return null;
    total += value;
  }
  return total;
}

function addNutrients(values: NutrientValues[]): NutrientValues {
  const macros = emptyMacros();
  for (const key of MACRO_KEYS) {
    macros[key] = addNullable(values.map((value) => value.macros[key]));
  }
  const micros = emptyMicros();
  for (const key of MICRO_KEYS) {
    micros[key] = addNullable(values.map((value) => value.micros[key]));
  }
  return { macros, micros };
}

function unknownCost(region: string | null, missingItem: string): CostRange {
  return {
    region,
    minEtb: null,
    maxEtb: null,
    known: false,
    rangeKind: 'unknown',
    missingItems: [missingItem],
  };
}

function costFromRange(
  region: string | null,
  min: number,
  max: number,
  itemName: string,
): CostRange {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < 0) {
    return unknownCost(region, itemName);
  }
  const low = Math.min(min, max);
  const high = Math.max(min, max);
  return {
    region,
    minEtb: low,
    maxEtb: high,
    known: true,
    rangeKind: high - low > EPSILON ? 'range' : 'single_point',
    missingItems: [],
  };
}

function scaleCost(cost: CostRange, factor: number): CostRange {
  if (!cost.known || cost.minEtb === null || cost.maxEtb === null) return cost;
  return {
    ...cost,
    minEtb: cost.minEtb * factor,
    maxEtb: cost.maxEtb * factor,
  };
}

function sumCosts(items: WorkingItem[], region: string | null): CostRange {
  const missing = items.flatMap((item) => item.cost.missingItems);
  if (items.some((item) => !item.cost.known)) {
    return {
      region,
      minEtb: null,
      maxEtb: null,
      known: false,
      rangeKind: 'unknown',
      missingItems: [...new Set(missing)],
    };
  }
  const min = items.reduce((sum, item) => sum + (item.cost.minEtb ?? 0), 0);
  const max = items.reduce((sum, item) => sum + (item.cost.maxEtb ?? 0), 0);
  return costFromRange(region, min, max, items.map((i) => i.food.name).join(', '));
}

function priceRangeForFood(
  food: FoodDefinition,
  region: string | null,
): { min: number; max: number } | null {
  if (!region) return null;
  const wanted = LOWER(region);
  const row = (food.prices ?? []).find((price) => LOWER(price.region) === wanted);
  if (!row || row.avg_price_per_kg === null || row.avg_price_per_kg === undefined) {
    return null;
  }
  const avg = Number(row.avg_price_per_kg);
  const rawMin =
    row.min_price_per_kg === null || row.min_price_per_kg === undefined
      ? avg
      : Number(row.min_price_per_kg);
  const rawMax =
    row.max_price_per_kg === null || row.max_price_per_kg === undefined
      ? avg
      : Number(row.max_price_per_kg);
  if (![avg, rawMin, rawMax].every((v) => Number.isFinite(v) && v > 0)) return null;
  return {
    min: Math.min(rawMin, rawMax, avg),
    max: Math.max(rawMin, rawMax, avg),
  };
}

function defaultEdiblePortion(food: FoodDefinition) {
  const edible = (food.portions ?? []).filter(
    (portion) => (portion.portion_type ?? 'edible') === 'edible',
  );
  if (edible.length === 0) return null;
  return edible.find((portion) => portion.is_default === true) ?? edible[0];
}

function asBoughtRatioForPortion(
  food: FoodDefinition,
  portions: NonNullable<FoodDefinition['portions']>,
  chosen: (typeof portions)[number],
): number | null {
  const asBought = (food.portions ?? []).filter(
    (portion) => portion.portion_type === 'as_bought',
  );
  if (asBought.length === 0) return null;
  const matching = chosen.pair_key
    ? asBought.find((portion) => portion.pair_key === chosen.pair_key)
    : undefined;
  const fallback =
    asBought.length === 1 && portions.filter((p) => (p.portion_type ?? 'edible') === 'edible').length === 1
      ? asBought[0]
      : undefined;
  const bought = matching ?? fallback;
  if (!bought) return null;
  const edibleGrams = Number(chosen.grams_equivalent);
  const boughtGrams = Number(bought.grams_equivalent);
  if (!(edibleGrams > 0) || !(boughtGrams > 0)) return null;
  return boughtGrams / edibleGrams;
}

function directPortionCost(
  food: FoodDefinition,
  edibleGrams: number,
  region: string | null,
): CostRange {
  const price = priceRangeForFood(food, region);
  if (!price || !region) return unknownCost(region, food.name);
  const portions = food.portions ?? [];
  const chosen =
    portions.find(
      (portion) =>
        (portion.portion_type ?? 'edible') === 'edible' &&
        Math.abs(Number(portion.grams_equivalent) - edibleGrams) < EPSILON,
    ) ??
    defaultEdiblePortion(food) ??
    undefined;
  if (!chosen) return unknownCost(region, food.name);
  const ratio = asBoughtRatioForPortion(food, portions, chosen);
  if (ratio === null) return unknownCost(region, food.name);
  const purchased = edibleGrams * ratio;
  return costFromRange(
    region,
    (price.min * purchased) / 1000,
    (price.max * purchased) / 1000,
    food.name,
  );
}

function recipeCost(price: RecipePrice | null | undefined): CostRange {
  if (!price) return unknownCost(null, 'recipe');
  return costFromRange(
    price.region,
    price.min_per_serving_etb,
    price.max_per_serving_etb,
    'recipe',
  );
}

function categoryKey(food: FoodDefinition): string {
  return LOWER(food.category) || `food:${food.id}`;
}

function ruleKind(rule: { rule_type?: string | null }): 'pair' | 'avoid' | null {
  const kind = TOKEN(rule.rule_type);
  if (!kind) return null;
  if (kind.startsWith('avoid') || kind.includes('incompatible') || kind.includes('forbid')) {
    return 'avoid';
  }
  if (kind.startsWith('pair') || kind.includes('complement')) return 'pair';
  return null;
}

function rulePeriodMatches(rule: { meal_period?: string | null }, period: MealPeriod): boolean {
  const value = LOWER(rule.meal_period);
  if (!value || value === 'any' || value === 'all') return true;
  return value
    .split(/[,/| ]+/)
    .filter(Boolean)
    .some((token) => normalizeMealPeriod(token) === period);
}

function ruleMatchesFood(
  rule: { related_food_id?: string | null; related_category_id?: string | null },
  other: FoodDefinition,
): boolean {
  if (rule.related_food_id && String(rule.related_food_id) === String(other.id)) {
    return true;
  }
  if (
    rule.related_category_id &&
    other.category_id &&
    String(rule.related_category_id) === String(other.category_id)
  ) {
    return true;
  }
  return false;
}

/**
 * Pairing rules are directional in storage but applied symmetrically here:
 * an avoid rule on either food blocks the pair, and an explicit pair rule on
 * either food gives the pairing a small ranking bonus.
 */
export function pairingEffect(
  a: FoodDefinition,
  b: FoodDefinition,
  period: MealPeriod,
): { avoid: boolean; pair: boolean } {
  let avoid = false;
  let pair = false;
  const pairs: Array<[FoodDefinition, FoodDefinition]> = [
    [a, b],
    [b, a],
  ];
  for (const [owner, other] of pairs) {
    for (const rule of owner.pairing_rules ?? []) {
      const kind = ruleKind(rule);
      if (!kind) continue;
      if (!rulePeriodMatches(rule, period)) continue;
      if (!ruleMatchesFood(rule, other)) continue;
      if (kind === 'avoid') avoid = true;
      if (kind === 'pair') pair = true;
    }
  }
  return { avoid, pair };
}

function profileBonusForItems(
  items: WorkingItem[],
  period: MealPeriod,
  profile: MealProfileRules,
): number {
  let bonus = 0;
  for (const item of items) bonus += prefBonus(item.food.id, profile);
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      if (pairingEffect(items[i].food, items[j].food, period).pair) {
        bonus -= 0.02;
      }
    }
  }
  return bonus;
}

export function weeklyUsageCapForFood(
  food: Pick<FoodDefinition, 'menu_role' | 'max_per_week' | 'meal_replacement_allowed'> | null | undefined,
): number {
  const explicit = Number(food?.max_per_week);
  if (Number.isFinite(explicit) && explicit > 0) return Math.floor(explicit);
  // Drinkables used as a snack are a light rotation item; using one as a full
  // meal replacement is stricter. Explicit catalog max_per_week always wins.
  if (food?.menu_role === 'drinkable') {
    return food.meal_replacement_allowed === true ? 1 : 2;
  }
  return 2;
}

function periodsFor(food: FoodDefinition): MealPeriod[] {
  // Per-period suitability rows take precedence over the legacy meal_type
  // label. A food with explicit suitability rows is only offered in the
  // periods verified for it (positive score).
  const suitability = food.meal_suitability ?? null;
  if (suitability && typeof suitability === 'object') {
    const periods = new Set<MealPeriod>();
    for (const [period, score] of Object.entries(suitability)) {
      if (!Number.isFinite(Number(score)) || Number(score) <= 0) continue;
      const normalized = normalizeMealPeriod(period);
      if (periods.has(normalized)) continue;
      const key = LOWER(period);
      if (['breakfast', 'lunch', 'dinner', 'snack'].some((item) => key.includes(item))) {
        periods.add(normalized);
      }
    }
    if (periods.size > 0) return [...periods];
  }
  const value = LOWER(food.meal_type);
  if (!value || value === 'any' || value === 'all') {
    return ['breakfast', 'lunch', 'dinner', 'snack'];
  }
  const periods = new Set<MealPeriod>();
  for (const token of value.split(/[,/| ]+/).filter(Boolean)) {
    periods.add(token.startsWith('snack') || token === 'supper' ? 'snack' : normalizeMealPeriod(token));
  }
  return [...periods];
}

function restrictionTokens(profile: MealProfileRules): string[] {
  return (profile.restrictions ?? []).map(TOKEN).filter(Boolean);
}

function isFastingOrVeganDay(profile: MealProfileRules, date: Date | null): {
  vegan: boolean;
  fasting: boolean;
} {
  const tokens = restrictionTokens(profile);
  const hasAny = (needles: string[]) =>
    tokens.some((token) => needles.some((needle) => token === needle || token.includes(needle)));
  const vegan = hasAny(['vegan', 'strict_vegan', 'plant_based', 'hudadi']);
  const series = hasAny(['series_fasting', 'filseta', 'nebiyat', 'ramadan']);
  const genericFasting = tokens.some(
    (token) => token === 'fasting' || token === 'tsom' || token.includes('fasting_tsom') || token.includes('tsom'),
  );
  const weekday = date ? date.getUTCDay() : new Date().getUTCDay();
  return {
    vegan,
    fasting: vegan || series || (genericFasting && (weekday === 3 || weekday === 5)),
  };
}

function allergenAliases(value: string): string[] {
  const key = LOWER(value);
  const map: Record<string, string[]> = {
    dairy: ['milk'],
    lactose: ['milk'],
    wheat: ['gluten'],
  };
  return [key, ...(map[key] ?? [])];
}

export function isFoodAllowedForProfile(
  food: FoodDefinition,
  calc: CalculatedFood,
  profile: MealProfileRules,
  period: MealPeriod,
  date: Date | null,
): boolean {
  if (!food.is_active) return false;
  if (!periodsFor(food).includes(period)) return false;

  const allergens = calc.allergens.map(LOWER);
  const allergies = [
    ...(profile.allergies ?? []),
    ...restrictionTokens(profile).filter((token) => token.includes('allerg')),
  ]
    .map(LOWER)
    .filter(Boolean);
  if (
    allergies.some((allergy) => {
      const labels = allergenAliases(allergy);
      return allergens.some((foodAllergen) =>
        labels.some((label) => foodAllergen.includes(label) || label.includes(foodAllergen)),
      );
    })
  ) {
    return false;
  }

  const tokens = restrictionTokens(profile);
  const hasRestriction = (needle: string) => tokens.some((token) => token.includes(needle));
  if (hasRestriction('halal') && allergens.includes('pork')) return false;
  if ((hasRestriction('dairy_free') || hasRestriction('lactose')) && allergens.includes('milk')) {
    return false;
  }
  if (hasRestriction('gluten_free') || hasRestriction('celiac')) {
    if (!calc.verified_tags.includes('gluten_free')) return false;
  }

  const { vegan, fasting } = isFastingOrVeganDay(profile, date);
  if (vegan && !calc.verified_tags.includes('vegan')) return false;
  if (fasting && !calc.verified_tags.includes('fasting_friendly')) return false;

  if (profile.prep_limitations?.some((limit) => TOKEN(limit).includes('no_cooking'))) {
    if (food.requires_cooking !== false) return false;
  }

  const avoidIds = new Set(
    [...(profile.dislikedFoodIds ?? []), ...(profile.avoidFoodIds ?? [])].map(String),
  );
  if (avoidIds.has(String(food.id))) return false;

  const disliked = (profile.disliked_foods ?? []).map(LOWER).filter(Boolean);
  const names = [food.name, food.name_am, food.name.split('(')[0]].map(LOWER).filter(Boolean);
  if (disliked.some((entry) => names.some((name) => name.includes(entry) || entry.includes(name)))) {
    return false;
  }
  return true;
}

function prefBonus(foodId: string, profile: MealProfileRules): number {
  const preferred = new Set(
    [...(profile.preferredFoodIds ?? []), ...(profile.likedFoodIds ?? [])].map(String),
  );
  return preferred.has(String(foodId)) ? -0.06 : 0;
}

function targetGap(nutrition: MacroValues, target: MealTarget): number {
  const checks: Array<{
    key: MacroKey;
    target: number | null | undefined;
    weight: number;
    deficitWeight: number;
    excessWeight: number;
  }> = [
    { key: 'calories_kcal', target: target.calories, weight: 0.4, deficitWeight: 0.75, excessWeight: 1.0 },
    { key: 'protein_g', target: target.protein, weight: 0.4, deficitWeight: 1.0, excessWeight: 0.15 },
    { key: 'carbs_g', target: target.carbs, weight: 0.1, deficitWeight: 0.3, excessWeight: 0.2 },
    { key: 'fat_g', target: target.fat, weight: 0.1, deficitWeight: 0.3, excessWeight: 0.2 },
  ];
  let weighted = 0;
  let totalWeight = 0;
  for (const check of checks) {
    const goal = Number(check.target);
    const actual = nutrition[check.key];
    if (!Number.isFinite(goal) || goal <= 0 || actual === null || actual === undefined) continue;
    const ratio = actual / goal;
    const gap =
      ratio < 1
        ? (1 - ratio) * check.deficitWeight
        : Math.min(ratio - 1, 2) * check.excessWeight;
    weighted += gap * check.weight;
    totalWeight += check.weight;
  }
  return totalWeight > 0 ? weighted / totalWeight : 0;
}

function budgetCostPenalty(
  cost: CostRange,
  budgetEtb: number | null,
  tier: string | null,
): number {
  if (budgetEtb && budgetEtb > 0) {
    if (!cost.known || cost.minEtb === null || cost.maxEtb === null) return 0.12;
    if (cost.maxEtb <= budgetEtb) return Math.min(0.04, (cost.minEtb / budgetEtb) * 0.04);
    if (cost.minEtb > budgetEtb) return 0.8 + Math.min(1, (cost.minEtb - budgetEtb) / budgetEtb);
    return 0.35;
  }
  const tierKey = LOWER(tier);
  if (tierKey === 'low') {
    if (!cost.known || cost.maxEtb === null) return 0.05;
    return Math.min(0.12, cost.maxEtb / 1000);
  }
  if (tierKey === 'medium') {
    if (!cost.known || cost.maxEtb === null) return 0.01;
    return Math.min(0.04, cost.maxEtb / 2000);
  }
  return 0;
}

function combineWorkingItems(items: WorkingItem[]): {
  nutrition: ComposedNutrition;
  cost: CostRange;
  totalGrams: number;
} {
  const values = addNutrients(items.map((item) => item.nutrients));
  const missing: string[] = [];
  for (const key of [...MACRO_KEYS, ...MICRO_KEYS]) {
    const value =
      key in values.macros
        ? values.macros[key as MacroKey]
        : values.micros[key as MicroKey];
    if (value === null || value === undefined) missing.push(key);
  }
  const coreMissing = MACRO_KEYS.some(
    (key) => values.macros[key] === null || values.macros[key] === undefined,
  );
  const nutrition: ComposedNutrition = {
    calories: values.macros.calories_kcal,
    protein: values.macros.protein_g,
    carbs: values.macros.carbs_g,
    fat: values.macros.fat_g,
    fiber: values.macros.fiber_g,
    macros: values.macros,
    micros: values.micros,
    complete: !coreMissing && missing.length === 0,
    missing,
  };
  return {
    nutrition,
    cost: items.length > 0 ? items[0].cost : unknownCost(null, 'meal'),
    totalGrams: items.reduce((sum, item) => sum + item.grams, 0),
  };
}

function mealScore(args: {
  nutrition: MacroValues;
  cost: CostRange;
  target: MealTarget;
  budgetEtb: number | null;
  tier: string | null;
  preferredBonus: number;
  usagePenalty?: number;
}): { score: number; gap: number } {
  const gap = targetGap(args.nutrition, args.target);
  const costPenalty = budgetCostPenalty(args.cost, args.budgetEtb, args.tier);
  return { score: gap + costPenalty + args.preferredBonus + (args.usagePenalty ?? 0), gap };
}

function addonUsagePenalty(
  items: WorkingItem[],
  usageCounts: Record<string, number> | null | undefined,
): number {
  if (!usageCounts) return 0;
  let total = 0;
  for (const item of items) {
    if (item.role !== 'addon') continue;
    const count = Number(usageCounts[String(item.food.id)] || 0);
    if (Number.isFinite(count) && count > 0) total += count * 0.08;
  }
  // Soft cap: encourages variety without dropping needed add-ons entirely.
  return Math.min(0.6, total);
}

function buildMainItem(
  food: FoodDefinition,
  calc: CalculatedFood,
  factor: number,
  region: string | null,
): WorkingItem | null {
  const recipe = calc.recipe;
  if (!recipe) {
    // Verified direct foods (for example a measured drinkable) can be a main
    // without a recipe only when a real serving amount exists.
    if (food.menu_role !== 'drinkable') return null;
    const portion = defaultEdiblePortion(food);
    const baseGrams =
      food.serving_volume_ml !== null && food.serving_volume_ml !== undefined && food.serving_volume_ml > 0
        ? Number(food.serving_volume_ml)
        : portion
          ? Number(portion.grams_equivalent)
          : 0;
    if (!(baseGrams > 0)) return null;
    const grams = baseGrams * factor;
    const baseCost = directPortionCost(food, baseGrams, region);
    return {
      role: 'main',
      food,
      calc,
      factor,
      grams,
      portionName:
        factor === 1
          ? portion?.portion_name ?? `1 serving (${baseGrams} ${food.serving_unit || 'g'})`
          : `${portion?.portion_name ?? '1 serving'} x ${factor}`,
      nutrients: scaleNutrients(calc.per_100g, grams / 100),
      cost: scaleCost(baseCost, factor),
      categoryKey: categoryKey(food),
      adjusted: Math.abs(factor - 1) > EPSILON,
    };
  }
  const basePrice = recipe.price;
  let cost = recipeCost(basePrice);
  cost.region = region;
  if (cost.known) {
    cost = {
      ...cost,
      rangeKind:
        (cost.maxEtb ?? 0) - (cost.minEtb ?? 0) > EPSILON ? 'range' : 'single_point',
    };
  }
  if (!basePrice && region) cost = unknownCost(region, food.name);
  const portion = defaultEdiblePortion(food);
  const baseName = portion?.portion_name ?? `1 serving (${Math.round(recipe.serving_grams)} g)`;
  return {
    role: 'main',
    food,
    calc,
    factor,
    grams: recipe.serving_grams * factor,
    portionName: factor === 1 ? baseName : `${baseName} x ${factor}`,
    nutrients: scaleNutrients(recipe.per_serving, factor),
    cost: scaleCost(cost, factor),
    categoryKey: categoryKey(food),
    adjusted: Math.abs(factor - 1) > EPSILON,
  };
}

function buildAddonItem(
  food: FoodDefinition,
  calc: CalculatedFood,
  factor: number,
  region: string | null,
): WorkingItem | null {
  const portion = defaultEdiblePortion(food);
  if (!portion) return null;
  const grams = Number(portion.grams_equivalent) * factor;
  if (!(grams > 0)) return null;
  const nutrients = calc.recipe
    ? scaleNutrients(calc.recipe.per_serving, factor)
    : scaleNutrients(calc.per_100g, grams / 100);
  const cost = calc.recipe?.price
    ? scaleCost(costFromRange(calc.recipe.price.region, calc.recipe.price.min_per_serving_etb, calc.recipe.price.max_per_serving_etb, food.name), factor)
    : scaleCost(directPortionCost(food, Number(portion.grams_equivalent), region), factor);
  return {
    role: 'addon',
    food,
    calc,
    factor,
    grams,
    portionName: factor === 1 ? portion.portion_name : `${portion.portion_name} x ${factor}`,
    nutrients,
    cost: { ...cost, region },
    categoryKey: categoryKey(food),
    adjusted: Math.abs(factor - 1) > EPSILON,
  };
}

function withTotals(
  items: WorkingItem[],
  region: string | null,
  args: {
    target: MealTarget;
    budgetEtb: number | null;
    tier: string | null;
    profile: MealProfileRules;
    mealPeriod: MealPeriod;
    usageCounts?: Record<string, number> | null;
  },
): BuiltMeal {
  const combined = combineWorkingItems(items);
  const cost = sumCosts(items, region);
  const score = mealScore({
    nutrition: combined.nutrition.macros,
    cost,
    target: args.target,
    budgetEtb: args.budgetEtb,
    tier: args.tier,
    preferredBonus: profileBonusForItems(items, args.mealPeriod, args.profile),
    usagePenalty: addonUsagePenalty(items, args.usageCounts),
  });
  return {
    main: items[0],
    addons: items.slice(1),
    items,
    nutrition: { ...combined.nutrition, missing: [...combined.nutrition.missing] },
    cost,
    score: score.score,
    gapScore: score.gap,
  };
}

function budgetStatusFor(
  cost: CostRange,
  budgetEtb: number | null,
): { status: BudgetStatus; note: string } {
  if (!budgetEtb || budgetEtb <= 0) {
    return {
      status: 'not_evaluated',
      note: 'No numeric meal budget was supplied; cost is shown without a budget verdict.',
    };
  }
  const budget = round(budgetEtb, 2);
  if (!cost.known || cost.minEtb === null || cost.maxEtb === null) {
    return {
      status: 'cost_unknown',
      note: `The ${budget} ETB budget could not be evaluated because a complete cost is unavailable.`,
    };
  }
  const min = round(cost.minEtb, 2);
  const max = round(cost.maxEtb, 2);
  if (max <= budgetEtb + EPSILON) {
    return {
      status: 'within',
      note: `Estimated cost is ${min}-${max} ETB, within the ${budget} ETB meal budget.`,
    };
  }
  if (min > budgetEtb + EPSILON) {
    return {
      status: 'over',
      note: `Estimated cost is ${min}-${max} ETB, above the ${budget} ETB meal budget.`,
    };
  }
  return {
    status: 'at_risk',
    note: `Estimated cost is ${min}-${max} ETB and crosses the ${budget} ETB meal budget.`,
  };
}

function suitabilityFor(
  nutrition: ComposedNutrition,
  target: MealTarget,
): NutritionalSuitability {
  if (
    nutrition.calories === null ||
    nutrition.protein === null ||
    !(target.calories > 0) ||
    !(target.protein > 0)
  ) {
    return {
      status: 'insufficient_data',
      label: 'Insufficient data to judge nutritional fit',
      score: 0,
      notes: ['Calories or protein data/target is missing.'],
    };
  }
  const calorieRatio = nutrition.calories / target.calories;
  const proteinRatio = nutrition.protein / target.protein;
  const notes: string[] = [];
  const macroChecks: Array<[string, number | null, number | null | undefined]> = [
    ['carbohydrate', nutrition.carbs, target.carbs],
    ['fat', nutrition.fat, target.fat],
    ['fibre', nutrition.fiber, target.fiber],
  ];
  for (const [label, actual, goal] of macroChecks) {
    if (actual === null) notes.push(`${label} is unknown`);
    else if (Number.isFinite(Number(goal)) && Number(goal) > 0) {
      const ratio = actual / Number(goal);
      if (ratio < 0.7) notes.push(`${label} is below the meal target`);
      else if (ratio > 1.35) notes.push(`${label} is above the meal target`);
    }
  }
  const score = Math.max(0, Math.min(1, 1 - targetGap(nutrition.macros, target)));
  if (calorieRatio >= 0.85 && calorieRatio <= 1.15 && proteinRatio >= 0.85) {
    return { status: 'good_fit', label: 'Good fit for this meal target', score, notes };
  }
  if (calorieRatio >= 0.65 && calorieRatio <= 1.35 && proteinRatio >= 0.65) {
    return {
      status: 'needs_adjustment',
      label: 'Close to target; portion or side adjustment would improve it',
      score,
      notes,
    };
  }
  return {
    status: 'off_target',
    label: 'Outside the meal target range',
    score,
    notes,
  };
}

function mapWorkingItem(item: WorkingItem): ComposedMealItem {
  return {
    role: item.role,
    foodId: item.food.id,
    name: item.food.name,
    nameAm: item.food.name_am ?? null,
    imageUrl: item.food.image_url ?? null,
    category: item.food.category ?? null,
    menuRole: item.food.menu_role ?? null,
    drinkable: item.food.menu_role === 'drinkable',
    portionName: item.portionName,
    portionGrams: round(item.grams, 1),
    servings: item.factor,
    adjusted: item.adjusted,
    nutrients: item.nutrients,
    calories: item.nutrients.macros.calories_kcal,
    protein: item.nutrients.macros.protein_g,
    carbs: item.nutrients.macros.carbs_g,
    fat: item.nutrients.macros.fat_g,
    fiber: item.nutrients.macros.fiber_g,
    cost: item.cost,
    allergens: item.calc.allergens,
  };
}

export function buildComposedFoodCandidate(
  catalog: ComposerCatalog,
  food: FoodDefinition,
  role: 'main' | 'addon',
  factor = 1,
): ComposedMealItem | null {
  const calc = catalog.calculation.items[food.id];
  if (!calc) return null;
  const item =
    role === 'main'
      ? buildMainItem(food, calc, factor, catalog.region)
      : buildAddonItem(food, calc, factor, catalog.region);
  return item ? mapWorkingItem(item) : null;
}

export function buildSuggestion(
  meal: BuiltMeal,
  args: {
    region: string | null;
    mealPeriod: MealPeriod;
    target: MealTarget;
    budgetEtb: number | null;
    tier: string | null;
  },
): ComposedMealSuggestion {
  const items = meal.items.map(mapWorkingItem);
  const main = items[0];
  const addons = items.slice(1);
  const plate = buildMealPlate(
    items.map((item) => ({
      foodId: item.foodId,
      name: item.name,
      nameAm: item.nameAm,
      role: item.role,
      drinkable: item.drinkable,
      portionName: item.portionName,
      servings: item.servings,
    })),
    { mealPeriod: args.mealPeriod },
  );
  const budget = budgetStatusFor(meal.cost, args.budgetEtb);
  const suitability = suitabilityFor(meal.nutrition, args.target);
  const title = addons.length
    ? `${main.name} + ${addons.map((item) => item.name.split(',')[0]).join(' + ')}`
    : main.name;
  const reasons: string[] = [];
  if (meal.nutrition.calories !== null && args.target.calories > 0) {
    const pct = Math.round((meal.nutrition.calories / args.target.calories) * 100);
    reasons.push(`${main.name} supplies ${pct}% of the calorie target`);
  }
  if (addons.length > 0) {
    reasons.push(
      `add-ons ${addons.map((item) => item.name.split(',')[0]).join(', ')} close part of the nutrient gap`,
    );
  } else {
    reasons.push('the main serving is sufficient, so no add-on was forced');
  }
  const hasPairingRule = meal.addons.some(
    (addon) => pairingEffect(meal.main.food, addon.food, args.mealPeriod).pair,
  );
  if (hasPairingRule) {
    reasons.push('the pairing follows a verified pairing rule');
  }
  reasons.push(suitability.label.toLowerCase());
  reasons.push(budget.note);

  const allergenUnion = [...new Set(items.flatMap((item) => item.allergens))].sort();
  const dataNotes: string[] = [];
  if (!meal.cost.known) {
    dataNotes.push(`missing price: ${meal.cost.missingItems.join(', ') || 'unknown item'}`);
  }
  if (meal.cost.rangeKind === 'single_point') {
    dataNotes.push('cost is a single-point estimate because no price range was recorded');
  }
  if (meal.nutrition.missing.length > 0) {
    dataNotes.push(`unknown nutrients: ${meal.nutrition.missing.join(', ')}`);
  }
  const calorieCoverage =
    meal.nutrition.calories !== null && args.target.calories > 0
      ? meal.nutrition.calories / args.target.calories
      : null;
  const proteinCoverage =
    meal.nutrition.protein !== null && args.target.protein > 0
      ? meal.nutrition.protein / args.target.protein
      : null;

  return {
    id: `meal:${args.mealPeriod}:${meal.main.food.id}:${meal.addons
      .map((item) => `${item.food.id}@${item.factor}`)
      .join('+') || 'none'}:${meal.main.factor}`,
    mealPeriod: args.mealPeriod,
    name: title,
    main,
    addons,
    items,
    plate,
    totalGrams: round(meal.items.reduce((sum, item) => sum + item.grams, 0), 1),
    nutrition: {
      ...meal.nutrition,
      calories: meal.nutrition.calories === null ? null : round(meal.nutrition.calories, 1),
      protein: meal.nutrition.protein === null ? null : round(meal.nutrition.protein, 1),
      carbs: meal.nutrition.carbs === null ? null : round(meal.nutrition.carbs, 1),
      fat: meal.nutrition.fat === null ? null : round(meal.nutrition.fat, 1),
      fiber: meal.nutrition.fiber === null ? null : round(meal.nutrition.fiber, 1),
    },
    cost: {
      ...meal.cost,
      minEtb: meal.cost.minEtb === null ? null : round(meal.cost.minEtb, 2),
      maxEtb: meal.cost.maxEtb === null ? null : round(meal.cost.maxEtb, 2),
    },
    budget: {
      mealBudgetEtb: args.budgetEtb && args.budgetEtb > 0 ? round(args.budgetEtb, 2) : null,
      tier: args.tier,
      status: budget.status,
      note: budget.note,
    },
    nutritionalSuitability: suitability,
    reason: `${reasons[0]}; ${reasons.slice(1).join('; ').replace(/\.+$/, '')}.`,
    allergens: allergenUnion,
    dataQuality: {
      prices: meal.cost.known ? 'complete' : 'missing',
      nutrition: meal.nutrition.missing.length === 0 ? 'complete' : 'partial',
      notes: dataNotes,
    },
    selection: {
      mainFoodId: meal.main.food.id,
      targetCalories: args.target.calories,
      targetProtein: args.target.protein,
      calorieCoverage: calorieCoverage === null ? null : round(calorieCoverage, 2),
      proteinCoverage: proteinCoverage === null ? null : round(proteinCoverage, 2),
    },
  };
}

/**
 * Compose up to maxSuggestions (1-3) distinct main-first meals from a
 * database-fed catalog.
 */
export function composeMealSuggestions(
  catalog: ComposerCatalog,
  request: ComposeMealRequest,
): ComposeMealResult {
  const region = catalog.region;
  const mealPeriod = normalizeMealPeriod(request.mealPeriod);
  const maxSuggestions = Math.max(1, Math.min(3, Math.floor(request.maxSuggestions ?? 1)));
  const maxAddons = Math.max(0, Math.min(2, Math.floor(request.maxAddons ?? 2)));
  const budgetEtb =
    request.budget?.mealBudgetEtb !== undefined && request.budget?.mealBudgetEtb !== null
      ? Number(request.budget.mealBudgetEtb)
      : null;
  const numericBudget = budgetEtb !== null && Number.isFinite(budgetEtb) && budgetEtb > 0 ? budgetEtb : null;
  const tier = request.budget?.tier ?? request.profile?.dailyBudgetTier ?? null;
  const profile = request.profile ?? {};
  const date = request.date ? new Date(request.date) : null;
  const usageCounts = request.usageCounts ?? null;
  const exclude = new Set((request.excludeMainIds ?? []).map(String));
  const onlyMainIds =
    request.onlyMainIds && request.onlyMainIds.length > 0
      ? new Set(request.onlyMainIds.map(String))
      : null;

  if (!(request.target.calories > 0) || !(request.target.protein > 0)) {
    throw new Error('Meal composition requires positive calorie and protein targets.');
  }

  const mainDefs = catalog.foods.filter(
    (food) => food.menu_role === 'main_prepared' || food.menu_role === 'drinkable',
  );
  const addonDefs = catalog.foods.filter((food) => food.menu_role === 'simple_addon');
  const eligibleMains = mainDefs.filter((food) => {
    const calc = catalog.calculation.items[food.id];
    if (!calc || exclude.has(String(food.id))) return false;
    if (onlyMainIds && !onlyMainIds.has(String(food.id))) return false;
    if (food.menu_role === 'drinkable') {
      // A drink may stand in for a snack; replacing a full meal requires
      // an explicit verified meal_replacement_allowed flag.
      const allowedPeriod = mealPeriod === 'snack' || food.meal_replacement_allowed === true;
      if (!allowedPeriod) return false;
      if (!calc.recipe) {
        const hasVolume =
          (food.serving_volume_ml !== null &&
            food.serving_volume_ml !== undefined &&
            food.serving_volume_ml > 0) ||
          defaultEdiblePortion(food) !== null;
        if (!hasVolume) return false;
      }
    } else if (!calc.recipe) {
      return false;
    }
    return isFoodAllowedForProfile(food, calc, profile, mealPeriod, date);
  });
  const eligibleAddons = addonDefs.filter((food) => {
    const calc = catalog.calculation.items[food.id];
    return (
      Boolean(calc) &&
      defaultEdiblePortion(food) !== null &&
      isFoodAllowedForProfile(food, calc, profile, mealPeriod, date)
    );
  });

  const mainFactors = request.optimizePortions === false ? [1] : STANDARD_FACTORS;
  const addonFactors = request.optimizePortions === false ? [1] : ADDON_FACTORS;
  const bestByMain: BuiltMeal[] = [];

  for (const mainFood of eligibleMains) {
    const mainCalc = catalog.calculation.items[mainFood.id];
    let bestForMain: BuiltMeal | null = null;

    for (const mainFactor of mainFactors) {
      const mainItem = buildMainItem(mainFood, mainCalc, mainFactor, region);
      if (!mainItem) continue;
      const baseArgs = {
        target: request.target,
        budgetEtb: numericBudget,
        tier,
        profile,
        mealPeriod,
        usageCounts,
      };
      let current = withTotals([mainItem], region, baseArgs);
      let currentGap = current.gapScore;

      for (let step = 0; step < maxAddons; step += 1) {
        let bestAddition: BuiltMeal | null = null;
        for (const addonFood of eligibleAddons) {
          if (current.items.some((item) => String(item.food.id) === String(addonFood.id))) continue;
          if (current.items.some((item) => item.categoryKey === categoryKey(addonFood))) continue;
          if (
            current.items.some(
              (item) => pairingEffect(item.food, addonFood, mealPeriod).avoid,
            )
          ) {
            continue;
          }
          const addonCalc = catalog.calculation.items[addonFood.id];
          for (const addonFactor of addonFactors) {
            const addonItem = buildAddonItem(addonFood, addonCalc, addonFactor, region);
            if (!addonItem) continue;
            const candidate = withTotals([...current.items, addonItem], region, baseArgs);
            if (!(candidate.gapScore < currentGap - 0.008)) continue;
            if (numericBudget) {
              if (current.cost.known && !candidate.cost.known) continue;
              if (
                current.cost.known &&
                candidate.cost.known &&
                (current.cost.maxEtb ?? 0) <= numericBudget &&
                (candidate.cost.maxEtb ?? 0) > numericBudget
              ) {
                continue;
              }
            }
            if (candidate.score >= current.score - 0.004) continue;
            if (!bestAddition || candidate.score < bestAddition.score - EPSILON) {
              bestAddition = candidate;
            }
          }
        }
        if (!bestAddition) break;
        current = bestAddition;
        currentGap = current.gapScore;
      }

      if (!bestForMain || current.score < bestForMain.score - EPSILON) {
        bestForMain = current;
      }
    }

    if (bestForMain) bestByMain.push(bestForMain);
  }

  bestByMain.sort((a, b) => {
    if (Math.abs(a.score - b.score) > EPSILON) return a.score - b.score;
    const aCost = a.cost.known ? a.cost.maxEtb ?? Number.POSITIVE_INFINITY : Number.POSITIVE_INFINITY;
    const bCost = b.cost.known ? b.cost.maxEtb ?? Number.POSITIVE_INFINITY : Number.POSITIVE_INFINITY;
    if (aCost !== bCost) return aCost - bCost;
    return a.main.food.name.localeCompare(b.main.food.name) || a.main.food.id.localeCompare(b.main.food.id);
  });

  const suggestions = bestByMain
    .slice(0, maxSuggestions)
    .map((meal) =>
      buildSuggestion(meal, {
        region,
        mealPeriod,
        target: request.target,
        budgetEtb: numericBudget,
        tier,
      }),
    );

  return {
    mealPeriod,
    region,
    suggestions,
    meta: {
      activeMainCount: mainDefs.length,
      eligibleMainCount: eligibleMains.length,
      eligibleAddonCount: eligibleAddons.length,
      returned: suggestions.length,
    },
  };
}
