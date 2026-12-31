import {
  CURATED_FOODS,
  canPair,
  resolveCuratedCatalog,
  servingMacros,
} from './curated-catalog';
import {
  CuratedPlannerService,
  isCuratedFoodAllowed,
  quantityBounds,
  servingTotals,
  type MealSplitTarget,
} from './curated-planner.service';
import {
  findCuratedFood,
  listSwapAlternatives,
  validateRequestedSwap,
  type SwapCandidateContext,
} from './curated-swap.helper';

const catalog = () => resolveCuratedCatalog([]);

const dateFor = (year: number, monthIndex: number, day: number) =>
  new Date(Date.UTC(year, monthIndex, day));

const weekDates = () =>
  Array.from({ length: 7 }, (_, i) => dateFor(2026, 0, 5 + i));

const threeMeals: MealSplitTarget[] = [
  { mealType: 'breakfast', calories: 600, protein: 30, carbs: 70, fat: 22 },
  { mealType: 'lunch', calories: 800, protein: 42, carbs: 105, fat: 27 },
  { mealType: 'dinner', calories: 600, protein: 36, carbs: 70, fat: 20 },
];

const baseProfile = (extra: any = {}) => ({
  goal: 'maintenance',
  daily_budget: 'medium',
  restrictions: [],
  allergies: [],
  disliked_foods: [],
  ...extra,
});

const dateByDow = (dow: number) => {
  const d = dateFor(2026, 0, 5);
  while (d.getUTCDay() !== dow) d.setUTCDate(d.getUTCDate() + 1);
  return new Date(d);
};

describe('curated catalog', () => {
  it('contains 20 unique curated foods with the four bases', () => {
    expect(CURATED_FOODS).toHaveLength(20);
    expect(new Set(CURATED_FOODS.map((f) => f.slug)).size).toBe(20);
    expect(CURATED_FOODS.filter((f) => f.isBase).map((f) => f.slug).sort()).toEqual(
      ['dabo', 'injera', 'kinche', 'potato'],
    );
  });

  it('resolves existing DB rows by exact name/alias and keeps synthetic UUIDs for unmatched ones', () => {
    const resolved = resolveCuratedCatalog([
      { food_id: '11111111-1111-4111-8111-111111111111', name: 'Teff Injera', image_url: 'x' },
      { food_id: '22222222-2222-4222-8222-222222222222', name: 'Red Lentil Stew (Misir Wot)' },
    ]);
    const injera = resolved.find((f) => f.slug === 'injera')!;
    const misir = resolved.find((f) => f.slug === 'misir')!;
    const shiro = resolved.find((f) => f.slug === 'shiro')!;
    expect(injera.dbFoodId).toBe('11111111-1111-4111-8111-111111111111');
    expect(injera.matchedInDb).toBe(true);
    expect(injera.imageUrl).toBe('x');
    expect(misir.dbFoodId).toBe('22222222-2222-4222-8222-222222222222');
    expect(shiro.matchedInDb).toBe(false);
    expect(shiro.dbFoodId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('pairs are symmetric', () => {
    const food = (slug: string) => CURATED_FOODS.find((f) => f.slug === slug)!;
    expect(canPair(food('injera') as any, food('misir') as any)).toBe(true);
    expect(canPair(food('misir') as any, food('injera') as any)).toBe(true);
    expect(canPair(food('kinche') as any, food('misir') as any)).toBe(false);
  });
});

describe('isCuratedFoodAllowed', () => {
  const food = (slug: string) => catalog().find((f) => f.slug === slug)!;

  it('respects allergies and derived gluten', () => {
    expect(isCuratedFoodAllowed(food('egg'), baseProfile({ allergies: ['egg'] }), dateByDow(1))).toBe(false);
    expect(isCuratedFoodAllowed(food('dabo'), baseProfile({ restrictions: ['Gluten Free'] }), dateByDow(1))).toBe(false);
    expect(isCuratedFoodAllowed(food('injera'), baseProfile({ restrictions: ['Gluten Free'] }), dateByDow(1))).toBe(true);
    expect(isCuratedFoodAllowed(food('ayib'), baseProfile({ restrictions: ['Dairy Free'] }), dateByDow(1))).toBe(false);
  });

  it('blocks animal foods on fasting days only', () => {
    const fasting = baseProfile({ restrictions: ['Fasting (Tsom)'] });
    expect(isCuratedFoodAllowed(food('doro-wot'), fasting, dateByDow(1))).toBe(true);
    expect(isCuratedFoodAllowed(food('doro-wot'), fasting, dateByDow(3))).toBe(false);
    expect(isCuratedFoodAllowed(food('egg'), fasting, dateByDow(5))).toBe(false);
    expect(isCuratedFoodAllowed(food('misir'), fasting, dateByDow(5))).toBe(true);
    expect(isCuratedFoodAllowed(food('doro-wot'), baseProfile({ restrictions: ['Vegan'] }), dateByDow(1))).toBe(false);
  });

  it('blocks high-tier foods on low budget and disliked foods', () => {
    expect(isCuratedFoodAllowed(food('beef-tibs'), baseProfile({ daily_budget: 'low' }), dateByDow(1))).toBe(false);
    expect(isCuratedFoodAllowed(food('misir'), baseProfile({ daily_budget: 'low' }), dateByDow(1))).toBe(true);
    expect(isCuratedFoodAllowed(food('kolo'), baseProfile({ disliked_foods: ['kolo'] }), dateByDow(1))).toBe(false);
  });
});

describe('CuratedPlannerService.planWeek', () => {
  it('builds a deterministic week with no duplicate food per day and only paired bases', () => {
    const input = {
      dates: weekDates(),
      mealSplits: threeMeals,
      profile: baseProfile(),
      catalog: catalog(),
      seed: 'user-1:2026-01-05',
    };
    const first = CuratedPlannerService.planWeek(input);
    const second = CuratedPlannerService.planWeek(input);
    expect(first.map((d) => d.meals.map((m) => m.items.map((i) => [i.slug, i.quantity])))).toEqual(
      second.map((d) => d.meals.map((m) => m.items.map((i) => [i.slug, i.quantity]))),
    );

    for (const day of first) {
      const slugs: string[] = [];
      const foodIds: string[] = [];
      let dayCals = 0;
      for (const meal of day.meals) {
        const bases = meal.items.filter((i) => i.food.isBase);
        const sides = meal.items.filter((i) => !i.food.isBase);
        if (bases.length > 0) {
          // Every base must be paired with at least one compatible food.
          expect(sides.length).toBeGreaterThan(0);
          for (const base of bases) {
            for (const side of sides) {
              expect(canPair(base.food, side.food)).toBe(true);
            }
          }
        }
        for (const item of meal.items) {
          slugs.push(item.slug);
          foodIds.push(item.food.dbFoodId);
          expect(item.quantity).toBeGreaterThanOrEqual(quantityBounds(item.food)[0]);
          expect(item.quantity).toBeLessThanOrEqual(quantityBounds(item.food)[1]);
          const expected = servingTotals(item.food, item.quantity);
          expect(item.calories).toBe(Math.round(expected.calories));
          dayCals += item.calories;
        }
      }
      // Strict same-day uniqueness.
      expect(new Set(slugs).size).toBe(slugs.length);
      expect(new Set(foodIds).size).toBe(foodIds.length);
      expect(dayCals).toBeGreaterThan(0);
    }
  });

  it('never serves a base alone and uses only curated foods for 4 meals', () => {
    const fourMeals: MealSplitTarget[] = [
      { mealType: 'breakfast', calories: 500, protein: 28, carbs: 60, fat: 18 },
      { mealType: 'snack_1', calories: 220, protein: 10, carbs: 28, fat: 8 },
      { mealType: 'lunch', calories: 800, protein: 42, carbs: 105, fat: 27 },
      { mealType: 'dinner', calories: 600, protein: 36, carbs: 70, fat: 20 },
    ];
    const days = CuratedPlannerService.planWeek({
      dates: weekDates().slice(0, 2),
      mealSplits: fourMeals,
      profile: baseProfile(),
      catalog: catalog(),
      seed: 'four-meals',
    });
    expect(days).toHaveLength(2);
    for (const day of days) {
      expect(day.meals.map((m) => m.mealType)).toEqual(['breakfast', 'snack_1', 'lunch', 'dinner']);
      const slugs: string[] = [];
      for (const meal of day.meals) {
        for (const item of meal.items) slugs.push(item.slug);
        const bases = meal.items.filter((i) => i.food.isBase);
        for (const base of bases) {
          expect(meal.items.length).toBeGreaterThan(1);
          expect(meal.items.some((i) => i !== base && canPair(base.food, i.food))).toBe(true);
        }
      }
      expect(new Set(slugs).size).toBe(slugs.length);
    }
  });

  it('applies fasting rules on Wed/Fri and allergy filters across the week', () => {
    const profile = baseProfile({
      restrictions: ['Fasting (Tsom)'],
      allergies: ['egg'],
    });
    const days = CuratedPlannerService.planWeek({
      dates: weekDates(),
      mealSplits: threeMeals,
      profile,
      catalog: catalog(),
      seed: 'fasting-egg-allergy',
    });
    for (const day of days) {
      const dow = day.date.getUTCDay();
      const fastingDay = dow === 3 || dow === 5;
      for (const meal of day.meals) {
        for (const item of meal.items) {
          // Egg allergy applies every day.
          expect(item.slug).not.toBe('egg');
          if (fastingDay) {
            expect(item.food.vegan).toBe(true);
            expect(item.food.fastingOk).toBe(true);
            expect(item.slug).not.toBe('doro-wot');
            expect(item.slug).not.toBe('beef-tibs');
            expect(item.slug).not.toBe('fish');
          }
        }
      }
    }
  });

  it('strict vegan + gluten-free profiles still get paired plans for 3 meals', () => {
    const profile = baseProfile({ restrictions: ['Vegan', 'Gluten Free'] });
    const days = CuratedPlannerService.planWeek({
      dates: [weekDates()[0]],
      mealSplits: [
        { mealType: 'breakfast', calories: 450, protein: 15, carbs: 70, fat: 12 },
        { mealType: 'lunch', calories: 700, protein: 30, carbs: 100, fat: 20 },
        { mealType: 'dinner', calories: 600, protein: 25, carbs: 80, fat: 18 },
      ],
      profile,
      catalog: catalog(),
      seed: 'vegan-gf',
    });
    const slugs = days[0].meals.flatMap((m) => m.items.map((i) => i.slug));
    for (const slug of slugs) {
      const f = catalog().find((x) => x.slug === slug)!;
      expect(f.vegan).toBe(true);
      expect(f.glutenFree).toBe(true);
    }
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('throws a descriptive error when hard constraints make a unique day impossible', () => {
    const profile = baseProfile({ restrictions: ['Vegan', 'Gluten Free'] });
    const fiveMeals: MealSplitTarget[] = [
      { mealType: 'breakfast', calories: 400, protein: 15, carbs: 60, fat: 10 },
      { mealType: 'snack_1', calories: 150, protein: 5, carbs: 20, fat: 5 },
      { mealType: 'lunch', calories: 650, protein: 25, carbs: 90, fat: 18 },
      { mealType: 'snack_2', calories: 150, protein: 5, carbs: 20, fat: 5 },
      { mealType: 'dinner', calories: 550, protein: 25, carbs: 75, fat: 15 },
    ];
    expect(() =>
      CuratedPlannerService.planWeek({
        dates: [weekDates()[0]],
        mealSplits: fiveMeals,
        profile,
        catalog: catalog(),
        seed: 'impossible',
      }),
    ).toThrow(/Cannot build a no-repeat curated meal plan/);
  });
});

describe('curated swap helper', () => {
  const food = (slug: string) => catalog().find((f) => f.slug === slug)!;
  const weekday = dateByDow(1);

  const baseCtx = (overrides: Partial<SwapCandidateContext> = {}): SwapCandidateContext => ({
    catalog: catalog(),
    currentFood: food('misir'),
    oldItem: {
      foodId: food('misir').dbFoodId,
      foodName: food('misir').name,
      mealPeriod: 'lunch',
      calories: 278,
      protein: 18.2,
      carbs: 39.6,
      fat: 6,
    },
    companions: [food('injera'), food('gomen')],
    usedSlugs: ['injera', 'gomen', 'potato', 'shiro', 'tikil-gomen'],
    usedFoodIds: [
      food('injera').dbFoodId,
      food('gomen').dbFoodId,
      food('potato').dbFoodId,
    ],
    usedNames: [food('injera').name, food('gomen').name, food('potato').name],
    profile: baseProfile(),
    date: weekday,
    likedIds: new Set(),
    limit: 12,
    ...overrides,
  });

  it('resolves names/aliases/parentheticals to curated foods', () => {
    expect(findCuratedFood(catalog(), 'Teff Injera')?.slug).toBe('injera');
    expect(findCuratedFood(catalog(), 'Red Lentil Stew (Misir Wot)')?.slug).toBe('misir');
    expect(findCuratedFood(catalog(), 'Misir Wot (Red Lentil Stew)')?.slug).toBe('misir');
    expect(findCuratedFood(catalog(), 'Boiled Eggs (Enkulal Qiqil)')?.slug).toBe('egg');
    expect(findCuratedFood(catalog(), 'not-a-real-food')).toBeNull();
  });

  it('returns deterministic, paired, non-duplicate alternatives with recalibrated macros', () => {
    const ctx = baseCtx();
    const first = listSwapAlternatives(ctx);
    const second = listSwapAlternatives({ ...ctx });
    expect(first.length).toBeGreaterThan(0);
    expect(first.map((a) => a.slug)).toEqual(second.map((a) => a.slug));

    const blocked = new Set(['injera', 'gomen', ...(ctx.usedSlugs || [])]);
    for (const alt of first) {
      expect(blocked.has(alt.slug)).toBe(false);
      const curated = food(alt.slug);
      // Must remain pairable with Injera (the base in this meal).
      expect(canPair(food('injera'), curated)).toBe(true);
      expect(alt.quantity).toBeGreaterThanOrEqual(quantityBounds(curated)[0]);
      expect(alt.quantity).toBeLessThanOrEqual(quantityBounds(curated)[1]);
      const expected = servingMacros(curated);
      expect(alt.calories).toBe(Math.round(expected.calories * alt.quantity));
      expect(alt.protein).toBe(Math.round(expected.protein * alt.quantity * 10) / 10);
      expect(alt.foodId).toBe(curated.dbFoodId);
    }
  });

  it('swapping a base only returns bases compatible with all accompaniments', () => {
    const injera = food('injera');
    const ctx = baseCtx({
      currentFood: injera,
      oldItem: {
        foodId: injera.dbFoodId,
        foodName: injera.name,
        mealPeriod: 'lunch',
        calories: 232,
        protein: 8.8,
        carbs: 46.4,
        fat: 1.4,
      },
      companions: [food('misir'), food('gomen')],
      usedSlugs: ['misir', 'gomen', 'potato', 'shiro', 'tikil-gomen'],
      usedFoodIds: [food('misir').dbFoodId, food('gomen').dbFoodId, food('potato').dbFoodId],
      usedNames: [food('misir').name, food('gomen').name, food('potato').name],
    });
    const alternatives = listSwapAlternatives(ctx);
    // Potato is already used at dinner; only Dabo remains as a lunch base.
    expect(alternatives.map((a) => a.slug)).toEqual(['dabo']);
    expect(alternatives[0].isBase).toBe(true);
  });

  it('validates explicit swaps and rejects duplicates / non-curated foods / unpaired results', () => {
    const ctx = baseCtx();
    const ok = validateRequestedSwap(ctx, 'kik');
    expect(ok.ok).toBe(true);
    expect(ok.food?.slug).toBe('kik');
    expect(ok.alternative?.calories).toBeGreaterThan(0);

    const duplicate = validateRequestedSwap(ctx, 'shiro');
    expect(duplicate.ok).toBe(false);
    expect(duplicate.reason).toMatch(/already used today/);

    const unknown = validateRequestedSwap(ctx, 'sushi platter');
    expect(unknown.ok).toBe(false);
    expect(unknown.reason).toMatch(/curated meal catalog/);

    // Replacing a stew with a second base in the same meal is invalid.
    const twoBases = validateRequestedSwap(ctx, 'dabo');
    expect(twoBases.ok).toBe(false);

    // Kinche cannot pair with Kolo, and bases cannot be served alone.
    const breakfast = baseCtx({
      currentFood: food('egg'),
      oldItem: {
        foodId: food('egg').dbFoodId,
        foodName: food('egg').name,
        mealPeriod: 'breakfast',
        calories: 143,
        protein: 12.6,
        carbs: 0.8,
        fat: 9.5,
      },
      companions: [food('kinche')],
      usedSlugs: ['kinche'],
      usedFoodIds: [food('kinche').dbFoodId],
      usedNames: [food('kinche').name],
    });
    expect(validateRequestedSwap(breakfast, 'kolo').ok).toBe(false);
    expect(validateRequestedSwap(breakfast, 'avocado').ok).toBe(true);
    expect(listSwapAlternatives(breakfast).some((a) => a.slug === 'kolo')).toBe(false);
  });

  it('returns an empty list when nothing valid remains for the day', () => {
    const allExceptCurrent = catalog()
      .filter((f) => f.slug !== 'misir')
      .map((f) => f.slug);
    const ctx = baseCtx({
      usedSlugs: allExceptCurrent,
      usedFoodIds: catalog().filter((f) => f.slug !== 'misir').map((f) => f.dbFoodId),
      usedNames: catalog().filter((f) => f.slug !== 'misir').map((f) => f.name),
    });
    expect(listSwapAlternatives(ctx)).toEqual([]);
  });

  it('enforces fasting rules on swap candidates', () => {
    const ctx = baseCtx({
      profile: baseProfile({ restrictions: ['Fasting (Tsom)'] }),
      date: dateByDow(5), // Friday
      usedSlugs: ['injera', 'gomen', 'potato', 'doro-wot'],
      usedFoodIds: [],
      usedNames: [],
    });
    const alternatives = listSwapAlternatives(ctx);
    expect(alternatives.length).toBeGreaterThan(0);
    for (const alt of alternatives) {
      const curated = food(alt.slug);
      expect(curated.vegan).toBe(true);
      expect(curated.fastingOk).toBe(true);
    }
  });
});
