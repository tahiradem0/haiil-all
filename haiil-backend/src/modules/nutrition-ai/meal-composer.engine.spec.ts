import {
  calculateCatalog,
  MACRO_KEYS,
  MICRO_KEYS,
  type FoodDefinition,
  type NutrientSource,
  type PortionInput,
  type PriceInput,
  type RecipeIngredientInput,
} from './recipe-nutrition.engine';
import {
  composeMealSuggestions,
  weeklyUsageCapForFood,
  type ComposerCatalog,
} from './meal-composer.engine';

const REGION = 'Addis Ababa';
const source: NutrientSource = { name: 'test fixture', ref: 'T-1', date: '2026-01-01' };

const macros = (
  calories: number,
  protein: number,
  carbs: number,
  fat: number,
  extra: Record<string, number | null> = {},
) => {
  const values: Record<string, number | null> = {
    calories_kcal: calories,
    protein_g: protein,
    carbs_g: carbs,
    fat_g: fat,
    fiber_g: 1,
    sugar_g: 1,
    saturated_fat_g: 0.5,
    trans_fat_g: 0,
    cholesterol_mg: 0,
  };
  for (const key of MACRO_KEYS) {
    if (!(key in values)) values[key] = 0;
  }
  return { ...values, ...extra };
};

const micros = () => Object.fromEntries(MICRO_KEYS.map((key) => [key, 1]));

const price = (
  avg: number,
  range?: { min: number; max: number },
): PriceInput => ({
  region: REGION,
  avg_price_per_kg: avg,
  min_price_per_kg: range?.min ?? null,
  max_price_per_kg: range?.max ?? null,
  source: 'test market',
  last_updated: '2026-12-01',
});

const portionPair = (edibleName: string, edibleGrams: number, boughtGrams?: number): PortionInput[] => {
  const portions: PortionInput[] = [
    {
      portion_name: edibleName,
      grams_equivalent: edibleGrams,
      portion_type: 'edible',
      pair_key: 'default',
      is_default: true,
    },
  ];
  if (boughtGrams) {
    portions.push({
      portion_name: `${edibleName} (as bought)`,
      grams_equivalent: boughtGrams,
      portion_type: 'as_bought',
      pair_key: 'default',
      is_default: false,
    });
  }
  return portions;
};

function ingredient(
  id: string,
  name: string,
  values: Record<string, number>,
  options: {
    category?: string;
    price?: PriceInput | null;
    portions?: PortionInput[];
    allergens?: string[];
    verified_tags?: string[];
    meal_type?: string;
    meal_suitability?: Record<string, number> | null;
    menu_role?: string | null;
    requires_cooking?: boolean | null;
    macroExtra?: Record<string, number | null>;
    omitMicros?: boolean;
  } = {},
): FoodDefinition {
  const microsValue = micros();
  if (options.omitMicros) {
    for (const key of Object.keys(microsValue)) (microsValue as any)[key] = null;
  }
  return {
    id,
    name,
    category: options.category ?? null,
    food_type: 'ingredient',
    is_active: true,
    meal_type: options.meal_type ?? 'any',
    meal_suitability: options.meal_suitability ?? null,
    menu_role: options.menu_role ?? null,
    requires_cooking: options.requires_cooking ?? null,
    macros_per_100g: macros(
      values.calories_kcal ?? 0,
      values.protein_g ?? 0,
      values.carbs_g ?? 0,
      values.fat_g ?? 0,
      options.macroExtra,
    ) as any,
    micros_per_100g: microsValue as any,
    sources: { macros: source, micros: options.omitMicros ? null : source },
    allergens: options.allergens ?? [],
    verified_tags: options.verified_tags ?? [],
    portions: options.portions ?? portionPair(`${name} 100 g`, 100, 100),
    prices: options.price === null ? [] : [options.price ?? price(100)],
  };
}

function preparedMain(args: {
  id: string;
  name: string;
  ingredients: RecipeIngredientInput[];
  servings?: number;
  finalWeight?: number;
  defaultPortionGrams?: number;
  allergens?: string[];
  verified_tags?: string[];
  menu_role?: string | null;
  requires_cooking?: boolean | null;
  meal_type?: string;
  meal_suitability?: Record<string, number> | null;
  is_active?: boolean;
  category?: string;
}): FoodDefinition {
  const servings = args.servings ?? 2;
  return {
    id: args.id,
    name: args.name,
    category: args.category ?? 'Main dishes',
    food_type: 'prepared_food',
    is_active: args.is_active ?? true,
    is_recipe: true,
    meal_type: args.meal_type ?? 'any',
    meal_suitability: args.meal_suitability ?? null,
    menu_role: args.menu_role === undefined ? 'main_prepared' : args.menu_role,
    requires_cooking: args.requires_cooking ?? null,
    allergens: args.allergens ?? [],
    verified_tags: args.verified_tags ?? [],
    sources: { macros: source, micros: source },
    portions: portionPair(
      `1 serving (${args.defaultPortionGrams ?? 250} g)`,
      args.defaultPortionGrams ?? 250,
    ),
    recipe: {
      servings,
      final_weight_g: args.finalWeight ?? 500,
      ingredients: args.ingredients,
    },
  };
}

function buildCatalog(foods: FoodDefinition[], region: string | null = REGION): ComposerCatalog {
  const calculation = calculateCatalog({ foods, region }, { region });
  return { foods, calculation, region: calculation.region };
}

function baseCatalog(overrides: { missingBananaPrice?: boolean } = {}) {
  const chicken = ingredient(
    'ing-chicken',
    'Chicken',
    { calories_kcal: 200, protein_g: 30, carbs_g: 0, fat_g: 5 },
    { category: 'Meat', price: price(200, { min: 180, max: 220 }) },
  );
  const oil = ingredient(
    'ing-oil',
    'Oil',
    { calories_kcal: 900, protein_g: 0, carbs_g: 0, fat_g: 100 },
    { category: 'Fats', price: price(100) },
  );
  const stew = preparedMain({
    id: 'main-stew',
    name: 'Chicken Stew',
    ingredients: [
      { ref: 'ing-chicken', quantity: 300, unit: 'g', grams_equivalent: 300 },
      { ref: 'ing-oil', quantity: 20, unit: 'g', grams_equivalent: 20 },
    ],
    finalWeight: 500,
    defaultPortionGrams: 250,
  });

  const lentil = ingredient(
    'ing-lentil',
    'Lentil',
    { calories_kcal: 116, protein_g: 9, carbs_g: 20, fat_g: 0.4 },
    { category: 'Legumes', price: price(80) },
  );
  const lentilMain = preparedMain({
    id: 'main-lentil',
    name: 'Lentil Bowl',
    ingredients: [{ ref: 'ing-lentil', quantity: 250, unit: 'g', grams_equivalent: 250 }],
    servings: 1,
    finalWeight: 250,
    defaultPortionGrams: 250,
    category: 'Legumes',
  });

  const banana = ingredient(
    'addon-banana',
    'Banana',
    { calories_kcal: 90, protein_g: 1, carbs_g: 23, fat_g: 0.3 },
    {
      category: 'Fruit',
      menu_role: 'simple_addon',
      price: overrides.missingBananaPrice ? null : price(50),
      portions: portionPair('1 medium banana', 100, 150),
    },
  );
  const yogurt = ingredient(
    'addon-yogurt',
    'Yogurt',
    { calories_kcal: 60, protein_g: 3.5, carbs_g: 5, fat_g: 4 },
    {
      category: 'Dairy',
      menu_role: 'simple_addon',
      allergens: ['milk'],
      price: price(80),
      portions: portionPair('1 cup yogurt', 200, 200),
    },
  );
  const almonds = ingredient(
    'addon-almonds',
    'Almonds',
    { calories_kcal: 600, protein_g: 21, carbs_g: 22, fat_g: 50 },
    {
      category: 'Nuts',
      menu_role: 'simple_addon',
      price: price(400),
      portions: portionPair('1 handful almonds', 20, 20),
    },
  );
  const milk = ingredient(
    'ing-milk',
    'Milk',
    { calories_kcal: 60, protein_g: 3, carbs_g: 5, fat_g: 3 },
    { category: 'Dairy', allergens: ['milk'], price: price(70) },
  );
  const creamed = preparedMain({
    id: 'main-creamed',
    name: 'Creamed Chicken',
    ingredients: [
      { ref: 'ing-chicken', quantity: 300, unit: 'g', grams_equivalent: 300 },
      { ref: 'ing-milk', quantity: 100, unit: 'ml', grams_equivalent: 100 },
    ],
    allergens: ['milk'],
  });

  return {
    chicken,
    oil,
    stew,
    lentil,
    lentilMain,
    banana,
    yogurt,
    almonds,
    milk,
    creamed,
    catalog: buildCatalog([chicken, oil, stew, lentil, lentilMain, banana, yogurt, almonds, milk, creamed]),
  };
}

describe('meal composer engine', () => {
  it('selects a main first and returns a complete suggestion', () => {
    const { catalog } = baseCatalog();
    const result = composeMealSuggestions(catalog, {
      mealPeriod: 'lunch',
      target: { calories: 600, protein: 60 },
      budget: { mealBudgetEtb: 100 },
      maxSuggestions: 1,
    });

    expect(result.suggestions).toHaveLength(1);
    const suggestion = result.suggestions[0];
    expect(suggestion.main.role).toBe('main');
    expect(suggestion.main.foodId).toBeDefined();
    expect(suggestion.nutrition.calories).toBeGreaterThan(0);
    expect(suggestion.cost.region).toBe(REGION);
    expect(suggestion.budget.status).toBe('within');
    expect(suggestion.reason).toContain(suggestion.main.name);
    expect(suggestion.nutritionalSuitability.status).toBeDefined();
    expect(suggestion.selection.mainFoodId).toBe(suggestion.main.foodId);
    expect(result.meta.eligibleMainCount).toBe(3);
  });

  it('adds an add-on only when it measurably improves the target gap', () => {
    const { catalog } = baseCatalog();
    const satisfied = composeMealSuggestions(catalog, {
      mealPeriod: 'lunch',
      target: { calories: 300, protein: 40 },
      excludeMainIds: ['main-lentil', 'main-creamed'],
      maxSuggestions: 1,
    });
    expect(satisfied.suggestions[0].main.foodId).toBe('main-stew');
    // The stew main alone (about 390 kcal / 45 g protein) fits; no forced add-on.
    expect(satisfied.suggestions[0].addons).toHaveLength(0);

    const hungry = composeMealSuggestions(catalog, {
      mealPeriod: 'lunch',
      target: { calories: 900, protein: 90 },
      excludeMainIds: ['main-lentil', 'main-creamed'],
      maxSuggestions: 1,
      maxAddons: 2,
    });
    const meal = hungry.suggestions[0];
    expect(meal.main.foodId).toBe('main-stew');
    expect(meal.addons.length).toBeGreaterThan(0);
    expect(meal.addons.length).toBeLessThanOrEqual(2);
    const ids = meal.items.map((item) => item.foodId);
    expect(new Set(ids).size).toBe(ids.length);
    const addonCategories = meal.addons.map((item) => item.category);
    expect(new Set(addonCategories).size).toBe(addonCategories.length);
  });

  it('returns up to three distinct mains when alternatives are requested', () => {
    const { catalog } = baseCatalog();
    const result = composeMealSuggestions(catalog, {
      mealPeriod: 'dinner',
      target: { calories: 500, protein: 35 },
      maxSuggestions: 3,
    });
    expect(result.suggestions).toHaveLength(3);
    const mains = result.suggestions.map((item) => item.main.foodId);
    expect(new Set(mains).size).toBe(3);
    const capped = composeMealSuggestions(catalog, {
      mealPeriod: 'dinner',
      target: { calories: 500, protein: 35 },
      maxSuggestions: 9,
    });
    expect(capped.suggestions.length).toBeLessThanOrEqual(3);
  });

  it('respects allergies, dislikes, meal periods and no-cooking limitations', () => {
    const { catalog } = baseCatalog();
    const allergy = composeMealSuggestions(catalog, {
      mealPeriod: 'lunch',
      target: { calories: 400, protein: 35 },
      profile: { allergies: ['milk'] },
      maxSuggestions: 3,
      maxAddons: 2,
    });
    for (const suggestion of allergy.suggestions) {
      expect(suggestion.main.foodId).not.toBe('main-creamed');
      expect(suggestion.items.every((item) => item.foodId !== 'addon-yogurt')).toBe(true);
      expect(suggestion.allergens).not.toContain('milk');
    }

    const dislike = composeMealSuggestions(catalog, {
      mealPeriod: 'lunch',
      target: { calories: 400, protein: 35 },
      profile: { disliked_foods: ['Lentil'] },
      maxSuggestions: 3,
    });
    expect(dislike.suggestions.some((item) => item.main.foodId === 'main-lentil')).toBe(false);

    const breakfastOnly = composeMealSuggestions(catalog, {
      mealPeriod: 'breakfast',
      target: { calories: 400, protein: 30 },
      maxSuggestions: 3,
    });
    // All fixtures are meal_type 'any', so they are valid for breakfast too.
    expect(breakfastOnly.meta.eligibleMainCount).toBeGreaterThan(0);
  });

  it('filters by meal period labels and unknown-cooking preparation limits', () => {
    const base = baseCatalog();
    const breakfastMain = preparedMain({
      id: 'main-breakfast',
      name: 'Breakfast Porridge',
      meal_type: 'breakfast',
      ingredients: [{ ref: 'ing-lentil', quantity: 250, unit: 'g', grams_equivalent: 250 }],
      servings: 1,
      finalWeight: 250,
    });
    const noCookMain = preparedMain({
      id: 'main-nocook',
      name: 'Ready Plate',
      meal_type: 'snack',
      requires_cooking: false,
      ingredients: [{ ref: 'ing-lentil', quantity: 250, unit: 'g', grams_equivalent: 250 }],
      servings: 1,
      finalWeight: 250,
    });
    const catalog = buildCatalog([base.lentil, base.chicken, base.oil, breakfastMain, noCookMain]);
    const breakfast = composeMealSuggestions(catalog, {
      mealPeriod: 'breakfast',
      target: { calories: 300, protein: 20 },
      maxSuggestions: 3,
    });
    expect(breakfast.suggestions.map((item) => item.main.foodId)).toEqual(['main-breakfast']);

    const snack = composeMealSuggestions(catalog, {
      mealPeriod: 'snack',
      target: { calories: 300, protein: 20 },
      profile: { prep_limitations: ['no_cooking'] },
      maxSuggestions: 3,
    });
    expect(snack.suggestions.map((item) => item.main.foodId)).toEqual(['main-nocook']);
  });

  it('uses verified meal_suitability rows before meal_type and excludes drafts/unclassified foods', () => {
    const base = baseCatalog();
    const lentilLine = [{ ref: 'ing-lentil', quantity: 250, unit: 'g', grams_equivalent: 250 }];
    const breakfastSnackMain = preparedMain({
      id: 'main-breakfast-snack',
      name: 'Breakfast Snack Plate',
      ingredients: lentilLine,
      servings: 1,
      finalWeight: 250,
      meal_type: 'any',
      meal_suitability: { breakfast: 90, snack: 75 },
    });
    const lunchMain = preparedMain({
      id: 'main-lunch-only',
      name: 'Lunch Only Plate',
      ingredients: lentilLine,
      servings: 1,
      finalWeight: 250,
      meal_type: 'any',
      meal_suitability: { breakfast: 0, lunch: 90 },
    });
    const dinnerFallback = preparedMain({
      id: 'main-dinner-fallback',
      name: 'Dinner Fallback Plate',
      ingredients: lentilLine,
      servings: 1,
      finalWeight: 250,
      meal_type: 'dinner',
      meal_suitability: null,
    });
    const inactiveBreakfast = preparedMain({
      id: 'main-inactive-draft',
      name: 'Unverified Breakfast Draft',
      ingredients: lentilLine,
      servings: 1,
      finalWeight: 250,
      is_active: false,
      meal_suitability: { breakfast: 90 },
    });
    const unclassifiedMain = preparedMain({
      id: 'main-unclassified',
      name: 'Unclassified Plate',
      ingredients: lentilLine,
      servings: 1,
      finalWeight: 250,
      menu_role: null,
      meal_suitability: { breakfast: 90 },
    });
    const catalog = buildCatalog([
      base.lentil,
      breakfastSnackMain,
      lunchMain,
      dinnerFallback,
      inactiveBreakfast,
      unclassifiedMain,
    ]);
    const idsFor = (mealPeriod: 'breakfast' | 'lunch' | 'dinner' | 'snack') =>
      composeMealSuggestions(catalog, {
        mealPeriod,
        target: { calories: 300, protein: 25 },
        maxSuggestions: 3,
      }).suggestions.map((suggestion) => suggestion.main.foodId);

    expect(idsFor('breakfast')).toEqual(['main-breakfast-snack']);
    expect(idsFor('lunch')).toEqual(['main-lunch-only']);
    expect(idsFor('dinner')).toEqual(['main-dinner-fallback']);
    expect(idsFor('snack')).toEqual(['main-breakfast-snack']);
  });

  it('evaluates low, medium and high numeric ETB budgets against complete meal costs', () => {
    const { catalog } = baseCatalog();
    const scenarios: Array<{ tier: 'low' | 'medium' | 'high'; budget: number }> = [
      { tier: 'low', budget: 25 },
      { tier: 'medium', budget: 50 },
      { tier: 'high', budget: 100 },
    ];

    for (const scenario of scenarios) {
      const result = composeMealSuggestions(catalog, {
        mealPeriod: 'lunch',
        target: { calories: 300, protein: 25 },
        budget: { mealBudgetEtb: scenario.budget, tier: scenario.tier },
        maxSuggestions: 3,
        maxAddons: 2,
      });
      expect(result.suggestions.length).toBeGreaterThan(0);
      for (const suggestion of result.suggestions) {
        expect(suggestion.budget.mealBudgetEtb).toBe(scenario.budget);
        expect(suggestion.budget.tier).toBe(scenario.tier);
        expect(suggestion.cost.known).toBe(true);
        expect(suggestion.cost.minEtb).not.toBeNull();
        expect(suggestion.cost.maxEtb).not.toBeNull();
        expect(suggestion.cost.minEtb!).toBeLessThanOrEqual(suggestion.cost.maxEtb!);
        expect(suggestion.budget.status).not.toBe('not_evaluated');
        expect(['within', 'at_risk', 'over']).toContain(suggestion.budget.status);
      }
      if (scenario.tier === 'low') {
        expect(result.suggestions[0].budget.status).toBe('within');
        expect(result.suggestions[0].cost.maxEtb!).toBeLessThanOrEqual(scenario.budget);
      }
    }
  });

  it('keeps a 7-day rotation under weekly main repetition caps', () => {
    const base = baseCatalog();
    const extraMain = preparedMain({
      id: 'main-extra-lentil',
      name: 'Extra Lentil Plate',
      ingredients: [{ ref: 'ing-lentil', quantity: 250, unit: 'g', grams_equivalent: 250 }],
      servings: 1,
      finalWeight: 250,
    });
    const catalog = buildCatalog([
      base.chicken,
      base.oil,
      base.stew,
      base.lentil,
      base.lentilMain,
      base.banana,
      base.yogurt,
      base.almonds,
      base.milk,
      base.creamed,
      extraMain,
    ]);
    const usage = new Map<string, number>();
    const selected: string[] = [];
    for (let day = 0; day < 7; day += 1) {
      const capped = [...usage.entries()]
        .filter(([, count]) => count >= 2)
        .map(([id]) => id);
      const result = composeMealSuggestions(catalog, {
        mealPeriod: 'lunch',
        target: { calories: 500, protein: 35 },
        budget: { mealBudgetEtb: 100 },
        excludeMainIds: capped,
        maxSuggestions: 1,
        maxAddons: 2,
      });
      expect(result.suggestions).toHaveLength(1);
      const id = String(result.suggestions[0].main.foodId);
      expect(capped).not.toContain(id);
      usage.set(id, (usage.get(id) || 0) + 1);
      selected.push(id);
    }
    expect(selected).toHaveLength(7);
    expect(new Set(selected).size).toBe(4);
    for (const count of usage.values()) expect(count).toBeLessThanOrEqual(2);
  });

  it('never evaluates a budget without a numeric cap and never invents price or nutrient values', () => {
    const { catalog } = baseCatalog({ missingBananaPrice: true });
    const noBudget = composeMealSuggestions(catalog, {
      mealPeriod: 'lunch',
      target: { calories: 400, protein: 40 },
      excludeMainIds: ['main-lentil', 'main-creamed'],
      maxSuggestions: 1,
    });
    expect(noBudget.suggestions[0].budget.status).toBe('not_evaluated');
    expect(noBudget.suggestions[0].budget.mealBudgetEtb).toBeNull();
    expect(noBudget.suggestions[0].budget.tier).toBeNull();

    // Tier alone is a preference, not a numeric verdict.
    const tierOnly = composeMealSuggestions(catalog, {
      mealPeriod: 'lunch',
      target: { calories: 400, protein: 40 },
      budget: { tier: 'low' },
      maxSuggestions: 1,
    });
    expect(tierOnly.suggestions[0].budget.status).toBe('not_evaluated');

    // A missing add-on price must not become zero: the item is unknown-cost.
    const withBanana = composeMealSuggestions(catalog, {
      mealPeriod: 'lunch',
      target: { calories: 1400, protein: 60 },
      excludeMainIds: ['main-lentil', 'main-creamed'],
      maxSuggestions: 1,
      maxAddons: 2,
    });
    const banana = withBanana.suggestions[0].items.find((item) => item.foodId === 'addon-banana');
    if (banana) {
      expect(banana.cost.known).toBe(false);
      expect(banana.cost.minEtb).toBeNull();
      expect(banana.cost.maxEtb).toBeNull();
      expect(withBanana.suggestions[0].cost.known).toBe(false);
      expect(withBanana.suggestions[0].budget.status).toBe('cost_unknown');
      expect(withBanana.suggestions[0].dataQuality.prices).toBe('missing');
    }

    const known = baseCatalog();
    const range = composeMealSuggestions(known.catalog, {
      mealPeriod: 'lunch',
      target: { calories: 400, protein: 40 },
      excludeMainIds: ['main-lentil', 'main-creamed'],
      maxSuggestions: 1,
    });
    expect(range.suggestions[0].cost.rangeKind).toBe('range');
    expect(range.suggestions[0].cost.minEtb!).toBeLessThan(range.suggestions[0].cost.maxEtb!);
  });

  it('reports over/at-risk budget explicitly instead of silently exceeding it', () => {
    const { catalog } = baseCatalog();
    const over = composeMealSuggestions(catalog, {
      mealPeriod: 'lunch',
      target: { calories: 400, protein: 40 },
      budget: { mealBudgetEtb: 5 },
      excludeMainIds: ['main-lentil', 'main-creamed'],
      maxSuggestions: 1,
    });
    expect(over.suggestions[0].budget.status).toBe('over');
    expect(over.suggestions[0].budget.note).toContain('above');

    const atRisk = composeMealSuggestions(catalog, {
      mealPeriod: 'lunch',
      target: { calories: 400, protein: 40 },
      budget: { mealBudgetEtb: 32 },
      excludeMainIds: ['main-lentil', 'main-creamed'],
      maxSuggestions: 1,
    });
    expect(['at_risk', 'within']).toContain(atRisk.suggestions[0].budget.status);
  });

  it('keeps unknown micronutrients null and reports them as missing', () => {
    const mainIngredient = ingredient(
      'ing-unknown',
      'Unknown Micro Ingredient',
      { calories_kcal: 120, protein_g: 20, carbs_g: 5, fat_g: 2 },
      { price: price(100), omitMicros: true },
    );
    const main = preparedMain({
      id: 'main-unknown-micros',
      name: 'Simple Protein Plate',
      ingredients: [{ ref: 'ing-unknown', quantity: 200, unit: 'g', grams_equivalent: 200 }],
      servings: 1,
      finalWeight: 200,
    });
    const catalog = buildCatalog([mainIngredient, main]);
    const result = composeMealSuggestions(catalog, {
      mealPeriod: 'lunch',
      target: { calories: 300, protein: 30 },
      maxSuggestions: 1,
      optimizePortions: false,
    });
    const suggestion = result.suggestions[0];
    expect(suggestion.nutrition.calories).toBeCloseTo(240, 5);
    expect(suggestion.nutrition.micros.sodium_mg).toBeNull();
    expect(suggestion.nutrition.missing).toContain('sodium_mg');
    expect(suggestion.nutrition.complete).toBe(false);
    expect(suggestion.dataQuality.nutrition).toBe('partial');
    expect(suggestion.dataQuality.notes.join(' ')).toContain('unknown nutrients');
  });

  it('applies database pairing avoid and pair rules to add-on selection', () => {
    const base = baseCatalog();
    const avoidMain: FoodDefinition = {
      ...base.stew,
      pairing_rules: [
        {
          rule_type: 'avoid',
          related_food_id: 'addon-yogurt',
          related_category_id: null,
          meal_period: null,
        },
      ],
    };
    const avoidCatalog = buildCatalog([
      base.chicken,
      base.oil,
      avoidMain,
      base.banana,
      base.yogurt,
      base.almonds,
    ]);
    const avoided = composeMealSuggestions(avoidCatalog, {
      mealPeriod: 'lunch',
      target: { calories: 900, protein: 90 },
      maxSuggestions: 1,
      maxAddons: 2,
    });
    expect(avoided.suggestions[0].items.some((item) => item.foodId === 'addon-yogurt')).toBe(false);

    const pairA = ingredient(
      'addon-pair-a',
      'Pair A',
      { calories_kcal: 120, protein_g: 12, carbs_g: 10, fat_g: 3 },
      {
        category: 'Fruit',
        menu_role: 'simple_addon',
        price: price(100),
        portions: portionPair('1 serving A', 100, 100),
      },
    );
    const pairB = ingredient(
      'addon-pair-b',
      'Pair B',
      { calories_kcal: 120, protein_g: 12, carbs_g: 10, fat_g: 3 },
      {
        category: 'Dairy',
        menu_role: 'simple_addon',
        price: price(100),
        portions: portionPair('1 serving B', 100, 100),
      },
    );
    const pairedMain: FoodDefinition = {
      ...base.stew,
      pairing_rules: [
        {
          rule_type: 'pair',
          related_food_id: 'addon-pair-b',
          related_category_id: null,
          meal_period: null,
        },
      ],
    };
    const pairedCatalog = buildCatalog([base.chicken, base.oil, pairedMain, pairA, pairB]);
    const paired = composeMealSuggestions(pairedCatalog, {
      mealPeriod: 'lunch',
      target: { calories: 600, protein: 75 },
      maxSuggestions: 1,
      maxAddons: 1,
    });
    expect(paired.suggestions[0].addons.map((item) => item.foodId)).toContain('addon-pair-b');
    expect(paired.suggestions[0].addons.some((item) => item.foodId === 'addon-pair-a')).toBe(false);
    expect(paired.suggestions[0].reason).toContain('pairing rule');
  });

  it('gently rotates add-ons using weekly usage counts without changing nutrition or cost', () => {
    const base = baseCatalog();
    const addonA = ingredient(
      'addon-rotate-a',
      'Rotate A',
      { calories_kcal: 120, protein_g: 12, carbs_g: 10, fat_g: 3 },
      {
        category: 'Fruit',
        menu_role: 'simple_addon',
        price: price(100),
        portions: portionPair('1 serving A', 100, 100),
      },
    );
    const addonB = ingredient(
      'addon-rotate-b',
      'Rotate B',
      { calories_kcal: 120, protein_g: 12, carbs_g: 10, fat_g: 3 },
      {
        category: 'Dairy',
        menu_role: 'simple_addon',
        price: price(100),
        portions: portionPair('1 serving B', 100, 100),
      },
    );
    const catalog = buildCatalog([
      base.chicken,
      base.oil,
      base.stew,
      addonA,
      addonB,
    ]);
    const request = {
      mealPeriod: 'lunch' as const,
      target: { calories: 900, protein: 90 },
      maxSuggestions: 1,
      maxAddons: 1,
    };
    const initial = composeMealSuggestions(catalog, request);
    expect(initial.suggestions[0].addons.map((item) => item.foodId)).toEqual(['addon-rotate-a']);
    const rotated = composeMealSuggestions(catalog, {
      ...request,
      usageCounts: { 'addon-rotate-a': 4 },
    });
    expect(rotated.suggestions[0].addons.map((item) => item.foodId)).toEqual(['addon-rotate-b']);
    expect(rotated.suggestions[0].cost).toEqual(initial.suggestions[0].cost);
    expect(rotated.suggestions[0].nutrition.calories).toBeCloseTo(
      initial.suggestions[0].nutrition.calories!,
      5,
    );
  });

  it('supports verified drinkables as snacks and restricts meal replacement', () => {
    const drinkBase = ingredient(
      'drink-juice',
      'Mango Juice',
      { calories_kcal: 60, protein_g: 1, carbs_g: 15, fat_g: 0.2 },
      {
        category: 'Fruit',
        menu_role: 'drinkable',
        price: price(80, { min: 70, max: 90 }),
        portions: portionPair('1 glass (250 ml)', 250, 250),
      },
    );
    const drink: FoodDefinition = {
      ...drinkBase,
      food_type: 'prepared_food',
      serving_unit: 'ml',
      serving_volume_ml: 250,
      meal_replacement_allowed: false,
    };
    const catalog = buildCatalog([drink]);
    const snack = composeMealSuggestions(catalog, {
      mealPeriod: 'snack',
      target: { calories: 150, protein: 3 },
      maxSuggestions: 1,
    });
    expect(snack.suggestions).toHaveLength(1);
    expect(snack.suggestions[0].main.foodId).toBe('drink-juice');
    expect(snack.suggestions[0].main.drinkable).toBe(true);

    const lunch = composeMealSuggestions(catalog, {
      mealPeriod: 'lunch',
      target: { calories: 300, protein: 10 },
      maxSuggestions: 1,
    });
    expect(lunch.suggestions).toHaveLength(0);

    const replacementCatalog = buildCatalog([{ ...drink, meal_replacement_allowed: true }]);
    const replacementLunch = composeMealSuggestions(replacementCatalog, {
      mealPeriod: 'lunch',
      target: { calories: 300, protein: 10 },
      maxSuggestions: 1,
    });
    expect(replacementLunch.suggestions).toHaveLength(1);

    expect(weeklyUsageCapForFood(drink)).toBe(2);
    expect(weeklyUsageCapForFood({ ...drink, meal_replacement_allowed: true })).toBe(1);
    expect(weeklyUsageCapForFood({ ...drink, max_per_week: 4 })).toBe(4);
    expect(weeklyUsageCapForFood({ menu_role: 'main_prepared', max_per_week: null })).toBe(2);
  });

  it('throws for non-positive calorie or protein targets', () => {
    const { catalog } = baseCatalog();
    expect(() =>
      composeMealSuggestions(catalog, {
        mealPeriod: 'lunch',
        target: { calories: 0, protein: 20 },
      }),
    ).toThrow(/positive calorie and protein/);
  });
});
