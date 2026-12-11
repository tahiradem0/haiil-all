import { DeepSeekNutritionService, DeepSeekPlanInput } from './deepseek-nutrition.service';

const food = (id: string, name: string) => ({
  food_id: id,
  name,
  name_am: name,
  food_macronutrients: { calories_kcal: 200, protein_g: 12, carbs_g: 25, fat_g: 5 },
  price_per_portion_etb: 60,
  vehicle_type: 'none',
  aiScore: 70,
});

const input: DeepSeekPlanInput = {
  dayCount: 1,
  mealSplits: [
    { mealType: 'breakfast', calories: 600, protein: 30, carbs: 70, fat: 18 },
    { mealType: 'lunch', calories: 800, protein: 45, carbs: 90, fat: 25 },
  ],
  dailyTargets: { calories: 2000, protein: 100, carbs: 200, fat: 60 },
  userProfile: { goal: 'muscle_gain', daily_budget: 'medium', restrictions: [] },
  recentFoodIds: [],
  eligibleByMeal: {
    breakfast: [food('a1', 'Boiled Eggs'), food('a2', 'Whole Milk')],
    lunch: [food('b1', 'Shiro Wot'), food('b2', 'Teff Injera')],
  },
  allFoods: [],
};

describe('DeepSeekNutritionService helpers', () => {
  it('builds a compact shortlist', () => {
    const shortlist = DeepSeekNutritionService.buildShortlist([food('a1', 'Boiled Eggs')]);
    expect(shortlist[0]).toEqual(expect.objectContaining({
      id: 'a1',
      name: 'Boiled Eggs',
      kcal: 200,
      protein: 12,
      price_etb: 60,
    }));
    expect(Object.keys(shortlist[0]).length).toBeLessThanOrEqual(10);
  });

  it('parses plain and fenced JSON safely', () => {
    expect(DeepSeekNutritionService.parseJson('{"ok":true}')).toEqual({ ok: true });
    expect(DeepSeekNutritionService.parseJson('```json\n{"ok":true}\n```')).toEqual({ ok: true });
    expect(DeepSeekNutritionService.parseJson('not json')).toBeNull();
    expect(DeepSeekNutritionService.parseJson(undefined)).toBeNull();
  });
});

describe('DeepSeekNutritionService.validatePlan', () => {
  it('drops hallucinated IDs and clamps unrealistic portions', () => {
    const raw = {
      days: [{
        dayIndex: 0,
        meals: [
          {
            mealType: 'breakfast',
            items: [
              { foodId: 'a1', quantity: 99 },
              { foodId: 'hallucinated', quantity: 1 },
            ],
          },
          { mealType: 'lunch', items: [{ foodId: 'b1', quantity: 0.1 }] },
        ],
      }],
    };
    const validated = DeepSeekNutritionService.validatePlan(raw, input);
    expect(validated).not.toBeNull();
    const breakfast = validated!.days[0].meals.find((m) => m.mealType === 'breakfast')!;
    expect(breakfast.items).toHaveLength(1);
    expect(breakfast.items[0].foodId).toBe('a1');
    expect(breakfast.items[0].quantity).toBe(4); // max portions for eggs
    const lunch = validated!.days[0].meals.find((m) => m.mealType === 'lunch')!;
    expect(lunch.items[0].quantity).toBe(0.25);
  });

  it('rejects the plan when a meal is missing or has no eligible food', () => {
    const missingMeal = {
      days: [{ dayIndex: 0, meals: [{ mealType: 'breakfast', items: [{ foodId: 'a1', quantity: 1 }] }] }],
    };
    expect(DeepSeekNutritionService.validatePlan(missingMeal, input)).toBeNull();

    const hallucinatedOnly = {
      days: [{
        dayIndex: 0,
        meals: [
          { mealType: 'breakfast', items: [{ foodId: 'nope', quantity: 1 }] },
          { mealType: 'lunch', items: [{ foodId: 'b1', quantity: 1 }] },
        ],
      }],
    };
    expect(DeepSeekNutritionService.validatePlan(hallucinatedOnly, input)).toBeNull();
  });

  it('rejects a main dish repeated more than twice', () => {
    const repeated: any = {
      days: Array.from({ length: 3 }, (_, dayIndex) => ({
        dayIndex,
        meals: [
          { mealType: 'breakfast', items: [{ foodId: 'a1', quantity: 1 }] },
          { mealType: 'lunch', items: [{ foodId: 'b1', quantity: 1 }] },
        ],
      })),
    };
    expect(DeepSeekNutritionService.validatePlan(repeated, { ...input, dayCount: 3 })).toBeNull();
  });
});

describe('DeepSeekNutritionService fallback', () => {
  it('returns null when no API key is configured', async () => {
    const previous = process.env.DEEPSEEK_API_KEY;
    try {
      delete process.env.DEEPSEEK_API_KEY;
      const service = new DeepSeekNutritionService();
      expect(await service.composePlan(input)).toBeNull();
      expect(await service.rankSwaps({
        mealPeriod: 'lunch', originalName: 'x', goal: 'maintenance',
        budget: 'medium', restrictions: [], currentSickness: [], candidates: [],
      })).toBeNull();
    } finally {
      if (previous === undefined) delete process.env.DEEPSEEK_API_KEY;
      else process.env.DEEPSEEK_API_KEY = previous;
    }
  });
});
