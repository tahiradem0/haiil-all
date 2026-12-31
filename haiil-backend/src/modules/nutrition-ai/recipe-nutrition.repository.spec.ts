import { loadNutritionCatalog } from './recipe-nutrition.repository';

function fakeFood(overrides: Record<string, any>) {
  return {
    food_id: 'food',
    name: 'Food',
    name_am: null,
    description: null,
    description_am: null,
    image_url: null,
    food_type: 'ingredient',
    is_active: true,
    is_recipe: false,
    meal_type: 'any',
    vehicle_type: null,
    menu_role: 'simple_addon',
    preparation_type: 'ready_to_eat',
    requires_cooking: false,
    serving_unit: null,
    serving_volume_ml: null,
    meal_replacement_allowed: null,
    max_per_week: null,
    cooked_yield_factor: null,
    cooked_yield_source: null,
    category_id: null,
    food_categories: null,
    food_macronutrients: {
      calories_kcal: 100,
      protein_g: 5,
      carbs_g: 15,
      fat_g: 2,
      fiber_g: 1,
      sugar_g: 1,
      saturated_fat_g: 0.5,
      trans_fat_g: 0,
      cholesterol_mg: 0,
    },
    food_micronutrients: {
      sodium_mg: 1,
      potassium_mg: 1,
      calcium_mg: 1,
      iron_mg: 1,
      magnesium_mg: 1,
      zinc_mg: 1,
      phosphorus_mg: 1,
      vitamin_a_mcg: 1,
      vitamin_c_mg: 1,
      vitamin_d_iu: 1,
      vitamin_b12_mcg: 1,
      folate_mcg: 1,
    },
    food_nutrient_sources: [],
    food_portions: [
      {
        portion_name: '1 serving',
        grams_equivalent: 100,
        portion_type: 'edible',
        pair_key: 'default',
        is_default: true,
      },
    ],
    food_prices: [
      {
        region: 'Addis Ababa',
        avg_price_per_kg: 100,
        min_price_per_kg: null,
        max_price_per_kg: null,
        source: 'test',
        last_updated: '2026-12-01',
      },
    ],
    food_allergens: [],
    food_tag_map: [],
    recipes: null,
    ...overrides,
  };
}

describe('nutrition catalog repository suitability mapping', () => {
  it('loads per-period suitability scores and excludes inactive drafts in activeOnly mode', async () => {
    const rows = [
      fakeFood({ food_id: 'active-food', name: 'Active Addon' }),
      fakeFood({
        food_id: 'inactive-draft',
        name: 'Inactive Draft',
        food_type: 'prepared_food',
        is_active: false,
        meal_type: null,
        menu_role: 'main_prepared',
        food_macronutrients: null,
        food_micronutrients: null,
        food_portions: [],
        food_prices: [],
      }),
    ];
    const suitabilityRows = [
      { food_id: 'active-food', suitability_score: 90, meal_types: { name: 'breakfast' } },
      { food_id: 'active-food', suitability_score: 75, meal_types: { name: 'dinner' } },
      { food_id: 'active-food', suitability_score: 0, meal_types: { name: 'snack' } },
    ];
    const prisma = {
      foods: { findMany: async () => rows },
      food_pairing_rules: { findMany: async () => [] },
      food_meal_suitability: { findMany: async () => suitabilityRows },
    };

    const activeOnly = await loadNutritionCatalog(prisma, 'Addis Ababa', { activeOnly: true });
    expect(activeOnly.foods.map((food) => food.name)).toEqual(['Active Addon']);
    expect(activeOnly.foods[0].meal_suitability).toEqual({ breakfast: 90, dinner: 75 });

    const all = await loadNutritionCatalog(prisma, 'Addis Ababa', { activeOnly: false });
    expect(all.foods).toHaveLength(2);
    expect(all.foods.find((food) => food.id === 'inactive-draft')?.meal_suitability).toBeNull();
  });
});
