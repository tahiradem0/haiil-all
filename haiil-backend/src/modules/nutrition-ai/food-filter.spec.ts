import { FoodFilterService } from './food-filter.service';

const makeFood = (id: string, goalScore: number, overrides: any = {}) => ({
  food_id: id,
  name: 'Test Dish',
  name_am: 'Test Dish',
  is_active: true,
  food_type: 'cooked',
  food_culture: 'global',
  food_macronutrients: { calories_kcal: 200, protein_g: 12, carbs_g: 25, fat_g: 5 },
  food_portions: [{ is_default: true, grams_equivalent: 100, portion_name: '1 plate', portion_name_am: '1 ሳህን' }],
  food_goal_scores: { muscle_gain_score: goalScore },
  food_tag_map: [],
  food_macro_index: {},
  food_allergens: [],
  food_meal_suitability: [],
  price_per_portion_etb: 60,
  vehicle_type: 'none',
  ...overrides,
});

describe('FoodFilterService.scoreFoods', () => {
  const profile = { goal: 'muscle_gain', restrictions: [], daily_budget: 'medium' };

  it('normalises 0-1 and 0-100 goal scores to the same bonus', () => {
    const scored = FoodFilterService.scoreFoods(
      [makeFood('fraction', 0.4), makeFood('percent', 40)],
      profile,
      [],
      'lunch',
    );
    const byId = new Map(scored.map((f) => [f.food_id, f.aiScore]));
    expect(byId.get('fraction')).toBe(byId.get('percent'));
  });

  it('uses inferred swap preferences when explicit feedback is sparse', () => {
    const foods = [makeFood('preferred'), makeFood('neutral'), makeFood('avoided')];
    const scored = FoodFilterService.scoreFoods(foods, {
      ...profile,
      food_preferences: {
        preferredFoodIds: ['preferred'],
        avoidFoodIds: ['avoided'],
      },
    }, [], 'lunch');
    const byId = new Map(scored.map((f) => [f.food_id, f.aiScore]));
    expect(byId.get('preferred')!).toBeGreaterThan(byId.get('neutral')!);
    expect(byId.get('avoided')!).toBeLessThan(byId.get('neutral')!);
  });

  it('rejects explicit dislikes by id', () => {
    const eligible = FoodFilterService.filterEligibleFoods(
      [makeFood('disliked'), makeFood('ok')],
      { ...profile, _dislikedFoodIds: new Set(['disliked']) },
      'lunch',
    );
    expect(eligible.map((f) => f.food_id)).toEqual(['ok']);
  });
});
