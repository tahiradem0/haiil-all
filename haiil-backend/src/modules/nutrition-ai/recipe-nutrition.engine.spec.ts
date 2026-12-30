import {
  NutritionCalculationError,
  calculateCatalog,
  findDependentFoodIds,
  getPlannerCandidates,
  recalculateFrom,
  type FoodDefinition,
  type MacroValues,
  type NutrientSource,
} from './recipe-nutrition.engine';

const ADDIS = 'Addis Ababa';

const source = (
  name = 'USDA FoodData Central',
  ref = 'SR-Legacy-test',
): NutrientSource => ({ name, ref, date: '2026-01-01' });

const price = (avgPricePerKg: number, region = ADDIS) => ({
  region,
  avg_price_per_kg: avgPricePerKg,
  source: 'test market survey',
  last_updated: '2026-12-01',
});

const noWastePortions = () => [
  {
    portion_name: '100 g edible',
    grams_equivalent: 100,
    portion_type: 'edible' as const,
    pair_key: 'p',
  },
  {
    portion_name: '100 g as bought',
    grams_equivalent: 100,
    portion_type: 'as_bought' as const,
    pair_key: 'p',
  },
];

const macroValues = (
  calories: number,
  protein: number,
  carbs: number,
  fat: number,
  extra: Partial<MacroValues> = {},
): MacroValues => ({
  calories_kcal: calories,
  protein_g: protein,
  carbs_g: carbs,
  fat_g: fat,
  fiber_g: 0,
  sugar_g: 0,
  saturated_fat_g: 0,
  trans_fat_g: 0,
  cholesterol_mg: 0,
  ...extra,
});

const ingredient = (
  id: string,
  name: string,
  macros: Partial<MacroValues> | null,
  overrides: Partial<FoodDefinition> = {},
): FoodDefinition => ({
  id,
  name,
  food_type: 'ingredient',
  is_active: true,
  is_recipe: false,
  macros_per_100g: macros,
  sources: { macros: source(), micros: source() },
  allergens: [],
  tags: [],
  verified_tags: [],
  portions: noWastePortions(),
  prices: [price(100)],
  ...overrides,
});

const buildDishCatalog = (): FoodDefinition[] => [
  ingredient(
    'avocado',
    'Avocado, raw',
    macroValues(160, 2, 8.5, 14.7, {
      fiber_g: 6.7,
      sugar_g: 0.7,
      saturated_fat_g: 2.1,
    }),
    {
      micros_per_100g: { sodium_mg: 7, potassium_mg: 485 },
      tags: ['vegan', 'color_green', 'fruit'],
      verified_tags: ['vegan', 'fasting_friendly', 'gluten_free'],
      portions: [
        {
          portion_name: '1 avocado (edible)',
          grams_equivalent: 100,
          portion_type: 'edible',
          pair_key: 'avocado',
          is_default: true,
        },
        {
          portion_name: '1 avocado (as bought)',
          grams_equivalent: 125,
          portion_type: 'as_bought',
          pair_key: 'avocado',
        },
      ],
      prices: [price(800)],
    },
  ),
  ingredient(
    'macaroni_cooked',
    'Macaroni, cooked',
    macroValues(158, 5.8, 30.9, 0.9, {
      fiber_g: 1.8,
      sugar_g: 0.6,
      saturated_fat_g: 0.2,
    }),
    {
      micros_per_100g: { sodium_mg: 5 },
      allergens: ['gluten'],
      tags: ['color_yellow'],
      verified_tags: ['vegan'],
      cooked_yield_factor: 2.4,
      cooked_yield_source: 'measured: 100 g dry -> 240 g cooked',
      prices: [price(120)],
    },
  ),
  ingredient(
    'beef_minced_cooked',
    'Beef, minced, cooked',
    macroValues(250, 26, 0, 15, {
      saturated_fat_g: 6,
      cholesterol_mg: 80,
    }),
    {
      micros_per_100g: { sodium_mg: 72 },
      tags: ['color_brown'],
      verified_tags: ['gluten_free'],
      cooked_yield_factor: 0.7,
      cooked_yield_source: 'measured: 100 g raw -> 70 g cooked',
      prices: [price(600)],
    },
  ),
  ingredient(
    'cheese',
    'Cheese',
    macroValues(402, 25, 1.3, 33, {
      sugar_g: 0.5,
      saturated_fat_g: 21,
      cholesterol_mg: 105,
    }),
    {
      micros_per_100g: { sodium_mg: 150 },
      allergens: ['milk'],
      tags: ['color_white'],
      verified_tags: ['gluten_free'],
      prices: [price(900)],
    },
  ),
  ingredient(
    'salt',
    'Salt',
    macroValues(0, 0, 0, 0),
    {
      micros_per_100g: { sodium_mg: 39000 },
      tags: ['color_white'],
      verified_tags: ['vegan', 'fasting_friendly', 'gluten_free'],
      prices: [price(20)],
    },
  ),
  {
    id: 'macaroni_beef_cheese_avocado',
    name: 'Macaroni with Beef, Cheese and Avocado',
    food_type: 'dish',
    is_active: false,
    is_recipe: true,
    recipe: {
      servings: 1,
      prep_time_min: 10,
      cook_time_min: 25,
      final_weight_g: 350,
      ingredients: [
        {
          ref: 'macaroni_cooked',
          quantity: 200,
          unit: 'g',
          grams_equivalent: 200,
          weight_basis: 'cooked',
          role: 'base',
        },
        {
          ref: 'beef_minced_cooked',
          quantity: 80,
          unit: 'g',
          grams_equivalent: 80,
          weight_basis: 'cooked',
          role: 'protein',
        },
        {
          ref: 'cheese',
          quantity: 20,
          unit: 'g',
          grams_equivalent: 20,
          weight_basis: 'edible',
          role: 'extra',
        },
        {
          ref: 'avocado',
          quantity: 0.5,
          unit: 'piece',
          grams_equivalent: 50,
          weight_basis: 'edible',
          role: 'fat',
        },
        {
          ref: 'salt',
          quantity: 1,
          unit: 'pinch',
          grams_equivalent: 0.5,
          weight_basis: 'edible',
          role: 'seasoning',
        },
      ],
      steps: [
        {
          step_number: 1,
          instruction: 'Cook macaroni and drain.',
          duration_minutes: 10,
        },
        {
          step_number: 2,
          instruction: 'Brown minced beef and season with salt.',
          duration_minutes: 10,
        },
        {
          step_number: 3,
          instruction: 'Combine with cheese and sliced avocado.',
          duration_minutes: 2,
        },
      ],
    },
  },
];

const errorCode = (fn: () => unknown): string | undefined => {
  try {
    fn();
  } catch (error) {
    return error instanceof NutritionCalculationError ? error.code : 'OTHER_ERROR';
  }
  return undefined;
};

describe('recipe nutrition engine - hand-checkable dish', () => {
  const input = { foods: buildDishCatalog(), region: ADDIS };

  it('calculates per-ingredient values, totals, per-serving summary, and per-100-g values', () => {
    const calc = calculateCatalog(input);
    const dish = calc.items.macaroni_beef_cheese_avocado;
    expect(dish).toBeDefined();
    expect(dish.per_100g.macros.calories_kcal).toBeCloseTo(193.2571428571, 6);

    const recipe = dish.recipe!;
    expect(recipe).not.toBeNull();
    expect(recipe.final_weight_g).toBe(350);
    expect(recipe.serving_grams).toBe(350);
    expect(recipe.total.macros.calories_kcal).toBeCloseTo(676.4, 6);
    expect(recipe.total.macros.protein_g).toBeCloseTo(38.4, 6);
    expect(recipe.total.macros.carbs_g).toBeCloseTo(66.31, 6);
    expect(recipe.total.macros.fat_g).toBeCloseTo(27.75, 6);
    expect(recipe.total.macros.fiber_g).toBeCloseTo(6.95, 6);
    expect(recipe.total.macros.sugar_g).toBeCloseTo(1.65, 6);
    expect(recipe.total.micros.sodium_mg).toBeCloseTo(296.1, 6);

    // servings = 1, so per-serving totals equal recipe totals
    expect(recipe.per_serving.macros.calories_kcal).toBeCloseTo(676.4, 6);
    expect(recipe.per_serving.macros.protein_g).toBeCloseTo(38.4, 6);
    expect(recipe.summary).toEqual({
      calories_kcal: recipe.per_serving.macros.calories_kcal,
      protein_g: recipe.per_serving.macros.protein_g,
      carbs_g: recipe.per_serving.macros.carbs_g,
      fat_g: recipe.per_serving.macros.fat_g,
      fiber_g: recipe.per_serving.macros.fiber_g,
      sugar_g: recipe.per_serving.macros.sugar_g,
      sodium_mg: recipe.per_serving.micros.sodium_mg,
    });

    expect(dish.per_100g.macros.protein_g).toBeCloseTo(10.9714285714, 6);
    expect(dish.per_100g.macros.carbs_g).toBeCloseTo(18.9457142857, 6);
    expect(dish.per_100g.macros.fat_g).toBeCloseTo(7.9285714286, 6);
    expect(dish.per_100g.macros.fiber_g).toBeCloseTo(1.9857142857, 6);
    expect(dish.per_100g.macros.sugar_g).toBeCloseTo(0.4714285714, 6);
    expect(dish.per_100g.micros.sodium_mg).toBeCloseTo(84.6, 6);

    const line = (ref: string) => recipe.lines.find((item) => item.ref === ref)!;
    expect(line('macaroni_cooked').nutrients.macros.calories_kcal).toBeCloseTo(316, 6);
    expect(line('beef_minced_cooked').nutrients.macros.calories_kcal).toBeCloseTo(200, 6);
    expect(line('cheese').nutrients.macros.calories_kcal).toBeCloseTo(80.4, 6);
    expect(line('avocado').nutrients.macros.calories_kcal).toBeCloseTo(80, 6);
    expect(line('salt').nutrients.micros.sodium_mg).toBeCloseTo(195, 6);
  });

  it('calculates price from as-bought and raw weights, with half an avocado as 1/16 of a kg', () => {
    const calc = calculateCatalog(input);
    const recipe = calc.items.macaroni_beef_cheese_avocado.recipe!;
    const line = (ref: string) => recipe.lines.find((item) => item.ref === ref)!;

    // macaroni: 200 g cooked / 2.4 yield = 83.333 g dry * 120 ETB/kg
    expect(line('macaroni_cooked').purchased_grams).toBeCloseTo(83.3333333333, 6);
    expect(line('macaroni_cooked').price_etb).toBeCloseTo(10, 6);

    // beef: 80 g cooked / 0.7 yield = 114.286 g raw * 600 ETB/kg
    expect(line('beef_minced_cooked').purchased_grams).toBeCloseTo(114.2857142857, 6);
    expect(line('beef_minced_cooked').price_etb).toBeCloseTo(68.5714285714, 6);

    expect(line('cheese').purchased_grams).toBeCloseTo(20, 6);
    expect(line('cheese').price_etb).toBeCloseTo(18, 6);

    // avocado: 50 g edible * 125/100 = 62.5 g as bought; 800 ETB/kg * 0.0625 = 50
    expect(line('avocado').purchased_grams).toBeCloseTo(62.5, 6);
    expect(line('avocado').price_etb).toBeCloseTo(50, 6);

    expect(line('salt').purchased_grams).toBeCloseTo(0.5, 6);
    expect(line('salt').price_etb).toBeCloseTo(0.01, 6);

    expect(recipe.price).not.toBeNull();
    expect(recipe.price!.region).toBe(ADDIS);
    expect(recipe.price!.total_etb).toBeCloseTo(146.5814285714, 6);
    expect(recipe.price!.per_serving_etb).toBeCloseTo(146.5814285714, 6);
  });

  it('propagates allergens, verified tags, color tags and source trace', () => {
    const calc = calculateCatalog(input);
    const dish = calc.items.macaroni_beef_cheese_avocado;

    expect(dish.allergens).toEqual(['gluten', 'milk']);
    // No single tag is verified by every ingredient.
    expect(dish.verified_tags).toEqual([]);
    expect(dish.color_tags).toEqual([
      'color_brown',
      'color_green',
      'color_white',
      'color_yellow',
    ]);

    // Every leaf ingredient contributes its macro (and provided micro) sources.
    expect(dish.source_trace.length).toBe(10);
    expect(dish.source_trace.every((entry) => entry.source.name === 'USDA FoodData Central')).toBe(true);
    expect(dish.source_trace.some((entry) => entry.nutrient_group === 'micros')).toBe(true);
  });

  it('keeps new dishes out of the planner until active and never suggests ingredients', () => {
    const calc = calculateCatalog(input);
    expect(calc.items.macaroni_beef_cheese_avocado.is_planner_eligible).toBe(false);
    expect(getPlannerCandidates(calc)).toEqual([]);

    const active = buildDishCatalog().map((food) =>
      food.id === 'macaroni_beef_cheese_avocado'
        ? { ...food, is_active: true }
        : food,
    );
    const activeCalc = calculateCatalog({ foods: active, region: ADDIS });
    const candidates = getPlannerCandidates(activeCalc);
    expect(candidates.map((item) => item.id)).toEqual(['macaroni_beef_cheese_avocado']);
    expect(activeCalc.items.avocado.is_planner_eligible).toBe(false);
  });
});

describe('recipe nutrition engine - nested foods, tags, null propagation, recalculation', () => {
  const buildNestedCatalog = (onionCalories = 40): FoodDefinition[] => [
    ingredient(
      'chickpea_flour',
      'Chickpea flour',
      macroValues(350, 20, 60, 6, { fiber_g: 10, sugar_g: 2 }),
      {
        micros_per_100g: { sodium_mg: 10 },
        tags: ['color_yellow'],
        verified_tags: ['vegan', 'fasting_friendly', 'gluten_free'],
        prices: [price(80)],
      },
    ),
    ingredient(
      'onion',
      'Onion',
      macroValues(onionCalories, 1.1, 9, 0.1, { fiber_g: 1.7 }),
      {
        micros_per_100g: { sodium_mg: 4 },
        tags: ['color_white'],
        verified_tags: ['vegan', 'fasting_friendly', 'gluten_free'],
        prices: [price(50)],
      },
    ),
    ingredient('unrelated', 'Unrelated', macroValues(10, 0, 2, 0), {
      prices: [price(10)],
    }),
    {
      id: 'shiro',
      name: 'Shiro wot',
      food_type: 'prepared_food',
      is_active: true,
      is_recipe: true,
      recipe: {
        servings: 2,
        final_weight_g: 500,
        ingredients: [
          {
            ref: 'chickpea_flour',
            quantity: 100,
            unit: 'g',
            grams_equivalent: 100,
            weight_basis: 'raw',
            role: 'base',
          },
          {
            ref: 'onion',
            quantity: 50,
            unit: 'g',
            grams_equivalent: 50,
            weight_basis: 'raw',
            role: 'vegetable',
          },
        ],
      },
    },
    {
      id: 'shiro_bowl',
      name: 'Shiro bowl',
      food_type: 'dish',
      is_active: true,
      is_recipe: true,
      recipe: {
        servings: 1,
        final_weight_g: 300,
        ingredients: [
          {
            ref: 'shiro',
            quantity: 300,
            unit: 'g',
            grams_equivalent: 300,
            weight_basis: 'cooked',
            role: 'base',
          },
        ],
      },
    },
  ];

  it('computes nested prepared foods and dishes, including inherited tags and cost', () => {
    const calc = calculateCatalog({ foods: buildNestedCatalog(), region: ADDIS });
    const shiro = calc.items.shiro;
    const bowl = calc.items.shiro_bowl;

    expect(shiro.per_100g.macros.calories_kcal).toBeCloseTo(74, 6); // (350 + 20) / 5
    expect(shiro.recipe!.per_serving.macros.calories_kcal).toBeCloseTo(185, 6);
    expect(shiro.recipe!.summary.calories_kcal).toBeCloseTo(185, 6);
    expect(shiro.recipe!.price!.total_etb).toBeCloseTo(10.5, 6);
    expect(shiro.recipe!.price!.per_serving_etb).toBeCloseTo(5.25, 6);

    expect(bowl.per_100g.macros.calories_kcal).toBeCloseTo(74, 6);
    expect(bowl.recipe!.lines[0].purchased_grams).toBeNull();
    expect(bowl.recipe!.lines[0].price_etb).toBeCloseTo(6.3, 6); // 10.5 * 300/500
    expect(bowl.recipe!.price!.total_etb).toBeCloseTo(6.3, 6);
    expect(bowl.allergens).toEqual([]);
    expect(bowl.verified_tags).toEqual(['fasting_friendly', 'gluten_free', 'vegan']);
    expect(bowl.color_tags).toEqual(['color_white', 'color_yellow']);

    // Both the prepared food and active dish are plannable; ingredients are not.
    expect(getPlannerCandidates(calc).map((item) => item.id)).toEqual([
      'shiro',
      'shiro_bowl',
    ]);
  });

  it('recalculates only the changed ingredient and its dependents in order', () => {
    const base = buildNestedCatalog(40);
    const onionDependents = findDependentFoodIds({ foods: base }, 'onion');
    expect(onionDependents).toEqual(['shiro', 'shiro_bowl']);

    const recalculated = recalculateFrom(
      { foods: base, region: ADDIS },
      'onion',
      { region: ADDIS },
    );
    expect(recalculated.order).toEqual(['onion', 'shiro', 'shiro_bowl']);
    expect(Object.keys(recalculated.items)).toEqual([
      'onion',
      'shiro',
      'shiro_bowl',
    ]);
    expect(recalculated.items.shiro_bowl.recipe!.total.macros.calories_kcal).toBeCloseTo(
      222,
      6,
    );

    const changed = buildNestedCatalog(400);
    const afterChange = recalculateFrom(
      { foods: changed, region: ADDIS },
      'onion',
      { region: ADDIS },
    );
    expect(afterChange.items.shiro.recipe!.total.macros.calories_kcal).toBeCloseTo(550, 6);
    expect(afterChange.items.shiro.per_100g.macros.calories_kcal).toBeCloseTo(110, 6);
    expect(afterChange.items.shiro_bowl.recipe!.total.macros.calories_kcal).toBeCloseTo(330, 6);
  });

  it('verified tags require every ingredient to be verified; allergens are unioned', () => {
    const catalog: FoodDefinition[] = [
      ingredient('a', 'Ingredient A', macroValues(100, 5, 10, 2), {
        allergens: ['milk'],
        tags: ['color_green'],
        verified_tags: ['vegan', 'gluten_free'],
      }),
      ingredient('b', 'Ingredient B', macroValues(50, 1, 8, 1), {
        allergens: ['milk', 'egg'],
        tags: ['color_white'],
        verified_tags: ['gluten_free'],
      }),
      {
        id: 'dish',
        name: 'Test dish',
        food_type: 'dish',
        is_active: false,
        is_recipe: true,
        recipe: {
          servings: 1,
          final_weight_g: 200,
          ingredients: [
            { ref: 'a', quantity: 100, unit: 'g', grams_equivalent: 100 },
            { ref: 'b', quantity: 100, unit: 'g', grams_equivalent: 100 },
          ],
        },
      },
    ];
    const calc = calculateCatalog({ foods: catalog });
    expect(calc.items.dish.verified_tags).toEqual(['gluten_free']);
    expect(calc.items.dish.allergens).toEqual(['egg', 'milk']);
    expect(calc.items.dish.color_tags).toEqual(['color_green', 'color_white']);
  });

  it('keeps unknown optional nutrients as null instead of zero', () => {
    const catalog: FoodDefinition[] = [
      ingredient('known_fiber', 'Known fiber', macroValues(100, 5, 10, 2, { fiber_g: 4 }), {
        micros_per_100g: { sodium_mg: 10 },
      }),
      ingredient('unknown_fiber', 'Unknown fiber', macroValues(50, 2, 5, 1, {
        fiber_g: null,
        sugar_g: 3,
      }), {
        micros_per_100g: { sodium_mg: 5 },
      }),
      {
        id: 'dish',
        name: 'Mixed dish',
        food_type: 'dish',
        is_active: false,
        is_recipe: true,
        recipe: {
          servings: 2,
          final_weight_g: 200,
          ingredients: [
            { ref: 'known_fiber', quantity: 100, unit: 'g', grams_equivalent: 100 },
            { ref: 'unknown_fiber', quantity: 100, unit: 'g', grams_equivalent: 100 },
          ],
        },
      },
    ];
    const calc = calculateCatalog({ foods: catalog });
    const dish = calc.items.dish;
    expect(dish.recipe!.total.macros.fiber_g).toBeNull();
    expect(dish.per_100g.macros.fiber_g).toBeNull();
    expect(dish.recipe!.summary.fiber_g).toBeNull();
    expect(dish.recipe!.total.macros.sugar_g).toBeCloseTo(3, 6); // 0 * 1 + 3 * 1
    expect(dish.recipe!.summary.sugar_g).toBeCloseTo(1.5, 6); // per serving
    expect(dish.recipe!.total.micros.sodium_mg).toBeCloseTo(15, 6);
  });
});

describe('recipe nutrition engine - fail loud on missing data and cycles', () => {
  it('rejects missing required macros, missing sources, and missing final weight', () => {
    expect(
      errorCode(() =>
        calculateCatalog({
          foods: [
            ingredient('bad', 'Bad macro', {
              ...macroValues(100, 10, 10, 10),
              protein_g: null,
            }),
          ],
        }),
      ),
    ).toBe('MISSING_REQUIRED_NUTRIENT');

    expect(
      errorCode(() =>
        calculateCatalog({
          foods: [
            ingredient('bad', 'No source', macroValues(100, 10, 10, 10), {
              sources: { macros: null, micros: null },
            }),
          ],
        }),
      ),
    ).toBe('MISSING_SOURCE');

    expect(
      errorCode(() =>
        calculateCatalog({
          foods: [
            ingredient('good', 'Good', macroValues(100, 10, 10, 10)),
            {
              id: 'bad_recipe',
              name: 'No final weight',
              food_type: 'prepared_food',
              is_active: true,
              is_recipe: true,
              recipe: {
                servings: 1,
                final_weight_g: null,
                ingredients: [
                  { ref: 'good', quantity: 100, unit: 'g', grams_equivalent: 100 },
                ],
              },
            },
          ],
        }),
      ),
    ).toBe('MISSING_FINAL_WEIGHT');
  });

  it('requires measured yield and yield source to price cooked-basis lines', () => {
    const makeCookedRecipe = (yieldFactor: number | null, yieldSource: string | null) => [
      ingredient('rice', 'Rice, cooked', macroValues(130, 3, 28, 0.3), {
        cooked_yield_factor: yieldFactor,
        cooked_yield_source: yieldSource,
        prices: [price(100)],
      }),
      {
        id: 'rice_dish',
        name: 'Rice dish',
        food_type: 'dish',
        is_active: false,
        is_recipe: true,
        recipe: {
          servings: 1,
          final_weight_g: 100,
          ingredients: [
            {
              ref: 'rice',
              quantity: 100,
              unit: 'g',
              grams_equivalent: 100,
              weight_basis: 'cooked',
            },
          ],
        },
      } as FoodDefinition,
    ];

    expect(
      errorCode(() =>
        calculateCatalog({ foods: makeCookedRecipe(null, null), region: ADDIS }),
      ),
    ).toBe('MISSING_YIELD');

    expect(
      errorCode(() =>
        calculateCatalog({
          foods: makeCookedRecipe(3, null),
          region: ADDIS,
        }),
      ),
    ).toBe('MISSING_SOURCE');

    const ok = calculateCatalog({
      foods: makeCookedRecipe(3, 'measured lab yield'),
      region: ADDIS,
    });
    // 100 g cooked / 3 = 33.333 g raw * 100 ETB/kg
    expect(ok.items.rice_dish.recipe!.price!.total_etb).toBeCloseTo(3.3333333333, 6);
  });

  it('requires explicit as-bought portions and a region price for pricing', () => {
    const food = ingredient('apple', 'Apple', macroValues(52, 0.3, 14, 0.2), {
      portions: [
        {
          portion_name: '1 apple (edible)',
          grams_equivalent: 100,
          portion_type: 'edible',
        },
      ],
      prices: [price(100)],
    });
    const dish: FoodDefinition = {
      id: 'apple_dish',
      name: 'Apple dish',
      food_type: 'dish',
      is_active: false,
      is_recipe: true,
      recipe: {
        servings: 1,
        final_weight_g: 100,
        ingredients: [
          { ref: 'apple', quantity: 100, unit: 'g', grams_equivalent: 100 },
        ],
      },
    };

    expect(
      errorCode(() => calculateCatalog({ foods: [food, dish], region: ADDIS })),
    ).toBe('MISSING_PORTION');

    const foodWithPortions = {
      ...food,
      portions: [
        ...noWastePortions(),
      ],
      prices: [price(100)],
    };
    expect(
      errorCode(() =>
        calculateCatalog({
          foods: [foodWithPortions, dish],
          region: 'Bahir Dar',
        }),
      ),
    ).toBe('MISSING_PRICE');

    const unknownPrice = {
      ...foodWithPortions,
      prices: [{ region: ADDIS, avg_price_per_kg: null }],
    };
    expect(
      errorCode(() =>
        calculateCatalog({ foods: [unknownPrice, dish], region: ADDIS }),
      ),
    ).toBe('MISSING_PRICE');

    // Without a region, price is simply not calculated.
    const noRegion = calculateCatalog({ foods: [food, dish] });
    expect(noRegion.items.apple_dish.recipe!.price).toBeNull();
  });

  it('detects direct and indirect recipe cycles', () => {
    const self: FoodDefinition = {
      id: 'self_dish',
      name: 'Self dish',
      food_type: 'prepared_food',
      is_active: false,
      is_recipe: true,
      recipe: {
        servings: 1,
        final_weight_g: 100,
        ingredients: [
          { ref: 'self_dish', quantity: 100, unit: 'g', grams_equivalent: 100 },
        ],
      },
    };
    expect(errorCode(() => calculateCatalog({ foods: [self] }))).toBe(
      'CYCLE_DETECTED',
    );

    const a: FoodDefinition = {
      id: 'a',
      name: 'Recipe A',
      food_type: 'prepared_food',
      is_active: false,
      is_recipe: true,
      recipe: {
        servings: 1,
        final_weight_g: 100,
        ingredients: [{ ref: 'b', quantity: 100, unit: 'g', grams_equivalent: 100 }],
      },
    };
    const b: FoodDefinition = {
      id: 'b',
      name: 'Recipe B',
      food_type: 'dish',
      is_active: false,
      is_recipe: true,
      recipe: {
        servings: 1,
        final_weight_g: 100,
        ingredients: [{ ref: 'a', quantity: 100, unit: 'g', grams_equivalent: 100 }],
      },
    };

    let message = '';
    try {
      calculateCatalog({ foods: [a, b] });
    } catch (error) {
      expect(error).toBeInstanceOf(NutritionCalculationError);
      expect((error as NutritionCalculationError).code).toBe('CYCLE_DETECTED');
      message = (error as Error).message;
    }
    expect(message).toContain('Recipe cycle detected');
  });

  it('rejects wrong three-level definitions and unknown references', () => {
    expect(
      errorCode(() =>
        calculateCatalog({
          foods: [
            {
              id: 'ing',
              name: 'Ing with recipe',
              food_type: 'ingredient',
              is_active: true,
              is_recipe: true,
              recipe: {
                servings: 1,
                final_weight_g: 100,
                ingredients: [],
              },
            },
          ],
        }),
      ),
    ).toBe('INVALID_INPUT');

    expect(
      errorCode(() =>
        calculateCatalog({
          foods: [
            {
              id: 'dish_without_recipe',
              name: 'Dish without recipe',
              food_type: 'dish',
              is_active: false,
              is_recipe: false,
            },
          ],
        }),
      ),
    ).toBe('INVALID_INPUT');

    expect(
      errorCode(() =>
        calculateCatalog({
          foods: [
            {
              id: 'bad_ref_dish',
              name: 'Bad ref',
              food_type: 'dish',
              is_active: false,
              is_recipe: true,
              recipe: {
                servings: 1,
                final_weight_g: 100,
                ingredients: [
                  { ref: 'missing', quantity: 100, unit: 'g', grams_equivalent: 100 },
                ],
              },
            },
          ],
        }),
      ),
    ).toBe('INVALID_REFERENCE');
  });
});
