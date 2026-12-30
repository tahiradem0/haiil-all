import {
  type CatalogInput,
  type FoodDefinition,
  type MacroValues,
} from './recipe-nutrition.engine';
import { composeMealSuggestions } from './meal-suggestion.engine';

const ADDIS = 'Addis Ababa';
const source = { name: 'USDA FoodData Central', ref: 'test', date: '2026-12-30' };

const macros = (
  calories_kcal: number,
  protein_g: number,
  carbs_g: number,
  fat_g: number,
): MacroValues => ({
  calories_kcal,
  protein_g,
  carbs_g,
  fat_g,
  fiber_g: 0,
  sugar_g: 0,
  saturated_fat_g: 0,
  trans_fat_g: 0,
  cholesterol_mg: 0,
});

const ingredient = (
  id: string,
  name: string,
  values: MacroValues,
  options: {
    defaultGrams?: number;
    tags?: string[];
    verified?: string[];
    allergens?: string[];
    pricePerKg?: number;
  } = {},
): FoodDefinition => {
  const defaultGrams = options.defaultGrams ?? 100;
  return {
    id,
    name,
    food_type: 'ingredient',
    is_active: true,
    is_recipe: false,
    macros_per_100g: values,
    micros_per_100g: { sodium_mg: 10 },
    sources: { macros: source, micros: source },
    allergens: options.allergens ?? [],
    tags: options.tags ?? [],
    verified_tags: options.verified ?? [],
    portions: [
      {
        portion_name: `${defaultGrams} g edible`,
        grams_equivalent: defaultGrams,
        portion_type: 'edible',
        pair_key: 'p',
        is_default: true,
      },
      {
        portion_name: `${defaultGrams} g as bought`,
        grams_equivalent: defaultGrams,
        portion_type: 'as_bought',
        pair_key: 'p',
      },
    ],
    prices: [
      {
        region: ADDIS,
        avg_price_per_kg: options.pricePerKg ?? 100,
        source: 'test price',
        last_updated: '2026-12-30',
      },
    ],
  };
};

const prepared = (
  id: string,
  name: string,
  stepInstruction: string,
  ingredientRefs: string[],
): FoodDefinition => ({
  id,
  name,
  food_type: 'prepared_food',
  is_active: true,
  is_recipe: true,
  allergens: [],
  tags: [],
  verified_tags: [],
  recipe: {
    servings: 2,
    final_weight_g: 300,
    prep_time_min: 5,
    cook_time_min: 15,
    ingredients: ingredientRefs.map((ref) => ({
      ref,
      quantity: 100,
      unit: 'g',
      grams_equivalent: 100,
      weight_basis: 'edible' as const,
    })),
    steps: [
      {
        step_number: 1,
        instruction: stepInstruction,
        instruction_am: 'የማብሰያ ደረጃ።',
        duration_minutes: 10,
      },
    ],
  },
});

const catalog: CatalogInput = {
  region: ADDIS,
  foods: [
    ingredient('rice', 'Rice, raw', macros(360, 7, 80, 1), {
      tags: ['color_white'],
      verified: ['vegan', 'fasting_friendly', 'gluten_free'],
    }),
    ingredient('macaroni', 'Macaroni, dry', macros(370, 13, 75, 2), {
      allergens: ['gluten'],
      verified: ['vegan', 'fasting_friendly'],
    }),
    ingredient('avocado', 'Avocado, raw', macros(160, 2, 8, 15), {
      defaultGrams: 70,
      tags: ['suggestion_addon', 'color_green'],
      verified: ['vegan', 'fasting_friendly', 'gluten_free'],
    }),
    ingredient('egg', 'Egg, boiled', macros(155, 13, 1, 11), {
      defaultGrams: 50,
      tags: ['suggestion_addon', 'color_yellow'],
      verified: ['gluten_free'],
      allergens: ['egg'],
    }),
    ingredient('beef', 'Beef, roasted', macros(200, 29, 0, 9), {
      defaultGrams: 75,
      tags: ['suggestion_addon', 'color_brown'],
      verified: ['gluten_free'],
      pricePerKg: 1200,
    }),
    prepared('rice_base', 'Spiced Rice with Onion', 'Cook the rice.', ['rice']),
    prepared('macaroni_base', 'Macaroni with Tomato', 'Boil the macaroni.', ['macaroni']),
  ],
};

describe('composeMealSuggestions', () => {
  it('combines cooked bases with raw add-ons into 5 calculated suggestions', () => {
    const result = composeMealSuggestions(catalog, { region: ADDIS, limit: 5 });
    expect(result.region).toBe(ADDIS);
    expect(result.meta).toMatchObject({
      base_count: 2,
      addon_count: 3,
      candidate_count: 12,
      returned: 5,
      limit: 5,
    });
    expect(result.suggestions).toHaveLength(5);

    const usedBases = new Set(result.suggestions.map((s) => s.base.food_id));
    expect(usedBases.size).toBe(2);

    const usedAddons = new Set(
      result.suggestions.flatMap((s) => s.addons.map((a) => a.food_id)),
    );
    expect([...usedAddons].sort()).toEqual(['avocado', 'beef', 'egg']);

    for (const suggestion of result.suggestions) {
      expect(suggestion.serving.servings).toBe(1);
      expect(suggestion.cost?.region).toBe(ADDIS);
      expect(suggestion.nutrition.per_serving.macros.calories_kcal).toBeGreaterThan(0);
      expect(suggestion.nutrition.per_100g.macros.calories_kcal).toBeGreaterThan(0);
      expect(suggestion.breakdown.length).toBeGreaterThanOrEqual(2);
      expect(suggestion.steps.some((step) => step.phase === 'base')).toBe(true);
      expect(suggestion.steps.some((step) => step.phase === 'assembly')).toBe(true);
      expect(suggestion.steps.every((step) => Boolean(step.instruction_am))).toBe(true);
      expect(suggestion.image_url).toContain(`/api/suggestions/${suggestion.id}/image.svg`);
      expect(suggestion.sources.length).toBeGreaterThan(0);
    }
  });

  it('derives allergens and verified tags from the used ingredients', () => {
    const result = composeMealSuggestions(catalog, { region: ADDIS, limit: 5 });
    const withEgg = result.suggestions.find((s) =>
      s.addons.some((a) => a.food_id === 'egg'),
    );
    expect(withEgg).toBeDefined();
    expect(withEgg!.allergens).toContain('egg');
    expect(withEgg!.verified_tags).not.toContain('vegan');

    const withMacaroni = result.suggestions.find(
      (s) => s.base.food_id === 'macaroni_base',
    );
    expect(withMacaroni).toBeDefined();
    expect(withMacaroni!.allergens).toContain('gluten');
    expect(withMacaroni!.verified_tags).not.toContain('gluten_free');
  });

  it('fails loudly when no cooked base or add-on is available', () => {
    expect(() =>
      composeMealSuggestions(
        { region: ADDIS, foods: catalog.foods.filter((f) => f.food_type === 'ingredient') },
        { region: ADDIS },
      ),
    ).toThrow(/cooked prepared_food/i);

    expect(() =>
      composeMealSuggestions(
        {
          region: ADDIS,
          foods: catalog.foods.map((f) =>
            f.food_type === 'ingredient'
              ? { ...f, tags: (f.tags ?? []).filter((tag) => tag !== 'suggestion_addon') }
              : f,
          ),
        },
        { region: ADDIS },
      ),
    ).toThrow(/suggestion_addon/i);
  });

  it('spreads 5 suggestions across distinct bases and add-ons in a broader catalog', () => {
    const foods: FoodDefinition[] = [
      ingredient('base_leaf', 'Base leaf', macros(360, 7, 80, 1), {
        verified: ['vegan'],
      }),
    ];
    for (let i = 1; i <= 10; i++) {
      foods.push(
        ingredient(`extra_${i}`, `Extra ${i}`, macros(100 + i * 10, 2 + i, 8, 5), {
          defaultGrams: 50,
          tags: ['suggestion_addon'],
          verified: ['vegan'],
        }),
      );
    }
    for (let i = 1; i <= 6; i++) {
      foods.push(prepared(`base_${i}`, `Base Dish ${i}`, 'Cook it.', ['base_leaf']));
    }

    const result = composeMealSuggestions({ region: ADDIS, foods }, { region: ADDIS, limit: 5 });
    expect(result.meta).toMatchObject({
      base_count: 6,
      addon_count: 10,
      candidate_count: 6 * (10 + 45),
      returned: 5,
    });
    expect(new Set(result.suggestions.map((s) => s.base.food_id)).size).toBe(5);

    const addonCounts = new Map<string, number>();
    for (const suggestion of result.suggestions) {
      for (const addon of suggestion.addons) {
        addonCounts.set(addon.food_id, (addonCounts.get(addon.food_id) ?? 0) + 1);
      }
    }
    expect(Math.max(...addonCounts.values())).toBe(1);
  });
});
