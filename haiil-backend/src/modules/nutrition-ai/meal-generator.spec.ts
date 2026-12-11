import { getMaxPortions, MealGeneratorService } from './meal-generator.service';

const makeFood = (
  id: string,
  name: string,
  kcal: number,
  protein: number,
  carbs: number,
  fat: number,
  extra: any = {},
) => ({
  food_id: id,
  name,
  name_am: name,
  image_url: null,
  price_per_portion_etb: 60,
  vehicle_type: 'none',
  food_tag_map: [],
  food_meal_suitability: [],
  food_allergens: [],
  food_macronutrients: { calories_kcal: kcal, protein_g: protein, carbs_g: carbs, fat_g: fat },
  food_portions: [{
    is_default: true,
    grams_equivalent: 100,
    portion_name: '1 plate',
    portion_name_am: '1 ሳህን',
  }],
  ...extra,
});

describe('getMaxPortions', () => {
  it('uses realistic caps for known food types', () => {
    expect(getMaxPortions('Whole Milk')).toBe(2);
    expect(getMaxPortions('Boiled Eggs')).toBe(4);
    expect(getMaxPortions('Teff Injera')).toBe(2.5);
    expect(getMaxPortions('Mystery Dish')).toBe(3);
  });
});

describe('MealGeneratorService.generateMeal', () => {
  const foods = [
    makeFood('f1', 'Shiro Wot', 320, 18, 28, 12, { food_macro_index: { protein_density: 0.4 } }),
    makeFood('f2', 'Teff Injera', 180, 5, 34, 1, { food_macro_index: { carb_density: 0.7 } }),
    makeFood('f3', 'Boiled Eggs', 140, 13, 1, 10, { food_macro_index: { protein_density: 0.6 } }),
    makeFood('f4', 'Banana', 90, 1, 23, 0),
  ].map((food, i) => ({ ...food, aiScore: 80 - i * 5 }));

  const target = { mealType: 'lunch', calories: 700, protein: 40, carbs: 75, fat: 20 };

  it('produces real items with plausible portions', () => {
    const items = MealGeneratorService.generateMeal(target, foods, { user_id: 'u1' }, foods);
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(item.quantity).toBeGreaterThan(0);
      expect(item.quantity).toBeLessThanOrEqual(getMaxPortions(item.foodName) + 0.01);
      expect(Number.isFinite(item.calories)).toBe(true);
    }
    const total = items.reduce((sum, item) => sum + item.calories, 0);
    expect(total).toBeGreaterThan(0);
  });

  it('creates different plans when a variation seed is supplied', () => {
    const equalFoods = Array.from({ length: 6 }, (_, i) => ({
      ...makeFood(`e${i}`, `Dish ${i}`, 200, 12, 25, 5),
      aiScore: 70,
    }));
    const firstIds = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const items = MealGeneratorService.generateMeal(
        target, equalFoods, { user_id: 'u1' }, equalFoods, { variationSeed: seed },
      );
      if (items[0]) firstIds.add(String(items[0].foodId));
    }
    expect(firstIds.size).toBeGreaterThan(1);
  });
});

describe('MealGeneratorService.calibrateItems', () => {
  const foods = [
    makeFood('m1', 'Fresh Whole Milk', 90, 8, 12, 5),
    makeFood('s1', 'Shiro Wot', 320, 18, 28, 12),
  ];

  it('ignores hallucinated food IDs and clamps portions', () => {
    const items = MealGeneratorService.calibrateItems(
      [
        { foodId: 'does-not-exist', quantity: 5 },
        { foodId: 'm1', quantity: 99 },
        { foodId: 's1', quantity: 1 },
      ],
      { mealType: 'breakfast', calories: 500, protein: 30, carbs: 60, fat: 15 },
      foods,
    );
    expect(items.map((i) => String(i.foodId))).not.toContain('does-not-exist');
    const milk = items.find((i) => i.foodId === 'm1');
    expect(milk).toBeDefined();
    expect(milk!.quantity).toBeLessThanOrEqual(2);
  });

  it('returns an empty meal when nothing is eligible', () => {
    expect(MealGeneratorService.calibrateItems(
      [{ foodId: 'unknown', quantity: 1 }],
      { mealType: 'lunch', calories: 500, protein: 30, carbs: 60, fat: 15 },
      foods,
    )).toEqual([]);
  });
});
