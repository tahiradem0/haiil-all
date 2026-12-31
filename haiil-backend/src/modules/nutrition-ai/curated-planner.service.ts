// Deterministic twin-food meal planner over the curated 20-food catalog.
//
// Guarantees:
//  - only curated foods are used
//  - every base (Injera, Dabo, Kinche, Potato) is paired with an accompaniment
//  - no food is repeated within the same Addis calendar day
//  - deterministic for the same user / week / seed
//  - portions stay within realistic bounds and macros are computed from the
//    curated values, never from client payloads.

import {
  CuratedFood,
  ResolvedCuratedFood,
  canPair,
  foodAllergens,
  servingMacros,
} from './curated-catalog';

export type SlotKind = 'breakfast' | 'main' | 'snack';

export interface MealSplitTarget {
  mealType: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface PlannedFoodItem {
  food: ResolvedCuratedFood;
  slug: string;
  quantity: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  priceEtb: number;
}

export interface PlannedMeal {
  mealType: string;
  items: PlannedFoodItem[];
}

export interface PlannedDay {
  date: Date;
  meals: PlannedMeal[];
  totals: { calories: number; protein: number; carbs: number; fat: number };
}

interface ComboCandidate {
  key: string;
  foods: ResolvedCuratedFood[];
  error: number;
  quantities: number[];
  totals: { calories: number; protein: number; carbs: number; fat: number };
}

interface UsageState {
  counts: Record<string, number>;
}

const QTY_BOUNDS: Record<CuratedFood['kind'], [number, number]> = {
  base: [0.5, 2.0],
  legume: [0.5, 2.0],
  protein: [0.5, 1.5],
  vegetable: [0.5, 2.0],
  egg: [0.5, 2.0],
  dairy: [0.5, 2.0],
  fruit: [0.5, 2.0],
  fat: [0.5, 2.0],
  snack: [0.5, 2.0],
};

export function quantityBounds(food: CuratedFood): [number, number] {
  return QTY_BOUNDS[food.kind] || [0.5, 2.0];
}

export function servingTotals(food: CuratedFood, quantity: number) {
  const base = servingMacros(food);
  return {
    calories: base.calories * quantity,
    protein: base.protein * quantity,
    carbs: base.carbs * quantity,
    fat: base.fat * quantity,
  };
}

export function buildPlanItem(food: ResolvedCuratedFood, quantity: number) {
  const q = Math.max(0.25, Math.round(Number(quantity || 1) * 100) / 100);
  const totals = servingTotals(food, q);
  return {
    foodId: food.dbFoodId,
    foodName: food.name,
    foodNameAm: food.nameAm,
    portionName: food.serving.name,
    portionNameAm: food.serving.nameAm,
    priceEtb: Math.round(food.priceEtb * q),
    vehicleType: food.vehicleType,
    quantity: q,
    calories: Math.round(totals.calories),
    protein: Math.round(totals.protein * 10) / 10,
    carbs: Math.round(totals.carbs * 10) / 10,
    fat: Math.round(totals.fat * 10) / 10,
    imageUrl: food.imageUrl,
  };
}

const lower = (value: any) => String(value || '').toLowerCase().trim();

export function normalizeMealPeriod(value: any): SlotKind {
  const v = lower(value);
  if (v.includes('breakfast') || v.includes('ቁርስ') || v.includes('suhoor')) return 'breakfast';
  if (v.includes('snack') || v.includes('supper') || v.includes('መክሰስ')) return 'snack';
  return 'main';
}

function slotKindFor(mealType: string): SlotKind {
  const v = lower(mealType);
  if (v.includes('breakfast')) return 'breakfast';
  if (v.includes('snack') || v.includes('supper')) return 'snack';
  return 'main';
}

function restrictionList(profile: any): string[] {
  return (Array.isArray(profile?.restrictions) ? profile.restrictions : [])
    .map((r: any) =>
      lower(r)
        .replace(/[^a-z0-9\u1200-\u137f]+/g, '_')
        .replace(/^_+|_+$/g, ''),
    )
    .filter(Boolean);
}

export function isFastingOrVeganDay(profile: any, date: Date): boolean {
  const restrictions = restrictionList(profile);
  const isVegan = restrictions.some((r) =>
    ['vegan', 'strict_vegan', 'plant_based', 'vegetarian_strict', 'hudadi'].some((k) => r.includes(k)),
  );
  if (isVegan) return true;
  const tsom = restrictions.some((r) => r.includes('tsom') || r.includes('fasting'));
  const dow = date.getUTCDay(); // 3 = Wed, 5 = Fri
  return tsom && (dow === 3 || dow === 5);
}

/**
 * Hard eligibility rules for a curated food (allergies, fasting/vegan,
 * budget, dislikes). Used by both the planner and the swap engine.
 */
export function isCuratedFoodAllowed(
  food: ResolvedCuratedFood,
  profile: any,
  date: Date,
): boolean {
  const restrictions = restrictionList(profile);
  const allergies = [
    ...(Array.isArray(profile?.allergies) ? profile.allergies : []),
    ...restrictions.filter((r) => r.includes('allerg')),
  ].map((a: any) => lower(a)).filter(Boolean);

  const allergens = foodAllergens(food).map((a) => lower(a));
  const wantsDairyFree = restrictions.some((r) => r.includes('dairy_free') || r.includes('lactose'));
  const wantsGlutenFree = restrictions.some((r) => r.includes('gluten_free') || r.includes('celiac'));
  const wantsHalal = restrictions.some((r) => r.includes('halal'));

  if (wantsDairyFree && allergens.includes('milk')) return false;
  if (wantsGlutenFree && (!food.glutenFree || allergens.includes('gluten'))) return false;
  // Map common allergen labels to the canonical tokens used by the catalog.
  const allergyAliases: Record<string, string[]> = {
    dairy: ['milk'],
    lactose: ['milk'],
    wheat: ['gluten'],
  };
  const allergyMatches = (a: string) => {
    const labels = [a, ...(allergyAliases[a] || [])];
    return allergens.some((fa) => labels.some((label) => fa.includes(label) || label.includes(fa)));
  };
  if (allergies.some(allergyMatches)) return false;
  if (wantsHalal && allergens.includes('pork')) return false;
  // Animal foods are only allowed when the catalog marks them fasting-safe and
  // the day itself is not a fasting / strict-vegan day.
  if (isFastingOrVeganDay(profile, date) && (!food.vegan || !food.fastingOk)) return false;

  const budget = lower(profile?.daily_budget || 'medium');
  if (budget === 'low' && (food.budgetTier === 'high' || food.priceEtb > 120)) return false;

  const disliked = [
    ...(Array.isArray(profile?.disliked_foods) ? profile.disliked_foods : []),
  ].map((d: any) => lower(d)).filter(Boolean);
  const names = [food.name, food.nameAm, ...food.dbAliases].map(lower);
  if (disliked.some((d: string) => names.some((n) => n.includes(d)))) return false;

  if (profile?._dislikedFoodIds instanceof Set) {
    const ids = [food.dbFoodId, food.slug].map(String);
    if (ids.some((id) => profile._dislikedFoodIds.has(id))) return false;
  }
  return true;
}

/** Generates all twin-valid combos for a slot kind from the eligible pool. */
function buildCombos(kind: SlotKind, eligible: ResolvedCuratedFood[]): ResolvedCuratedFood[][] {
  const hasRole = (food: ResolvedCuratedFood, role: 'breakfast' | 'lunch' | 'dinner' | 'snack') =>
    food.mealRoles.includes(role);
  const combos: ResolvedCuratedFood[][] = [];
  const seen = new Set<string>();
  const add = (items: ResolvedCuratedFood[]) => {
    if (items.length === 0) return;
    if (new Set(items.map((i) => i.slug)).size !== items.length) return;
    const key = items.map((i) => i.slug).sort().join('+');
    if (seen.has(key)) return;
    seen.add(key);
    combos.push(items);
  };

  if (kind === 'breakfast') {
    const breakfastFoods = eligible.filter((f) => hasRole(f, 'breakfast'));
    const bases = breakfastFoods.filter((f) => f.isBase);
    const completions = breakfastFoods.filter((f) => !f.isBase);
    for (const base of bases) {
      for (const side of completions) {
        if (!canPair(base, side)) continue;
        add([base, side]);
        for (const extra of completions) {
          if (extra.slug === side.slug) continue;
          // base + protein/dairy + fruit gives a fuller breakfast when calories allow.
          const isFruit = extra.kind === 'fruit' || extra.kind === 'fat';
          const sideIsFruit = side.kind === 'fruit' || side.kind === 'fat';
          if (isFruit !== sideIsFruit && canPair(base, extra)) {
            add([base, side, extra]);
          }
        }
      }
    }
    // Fruit options for restrictive profiles (vegan + gluten-free) where no
    // breakfast base can legally pair with anything.
    const fruit = breakfastFoods.find((f) => f.slug === 'banana');
    const avocado = breakfastFoods.find((f) => f.slug === 'avocado');
    if (fruit && avocado) add([fruit, avocado]);
    if (fruit) add([fruit]);
    if (avocado) add([avocado]);
  } else if (kind === 'main') {
    const bases = eligible.filter((f) => f.isBase && (hasRole(f, 'lunch') || hasRole(f, 'dinner')));
    const mains = eligible.filter(
      (f) =>
        (f.kind === 'legume' || f.kind === 'protein') &&
        (hasRole(f, 'lunch') || hasRole(f, 'dinner')),
    );
    const veggies = eligible.filter(
      (f) => f.kind === 'vegetable' && (hasRole(f, 'lunch') || hasRole(f, 'dinner')),
    );
    for (const base of bases) {
      for (const main of mains) {
        if (!canPair(base, main)) continue;
        // Base + stew/protein is always a complete twin pair; greens/salad add
        // fibre and vitamins when the profile allows them.
        add([base, main]);
        for (const veg of veggies) {
          if (!canPair(base, veg)) continue;
          add([base, main, veg]);
        }
      }
    }
  } else {
    const snacks = eligible.filter((f) => hasRole(f, 'snack'));
    // A base (Dabo) must never be offered alone as a snack.
    for (const food of snacks) {
      if (!food.isBase) add([food]);
    }
    const bySlug = new Map(snacks.map((f) => [f.slug, f]));
    const pairs: Array<[string, string]> = [
      ['kolo', 'banana'],
      ['kolo', 'avocado'],
      ['ayib', 'banana'],
      ['banana', 'avocado'],
      ['dabo', 'banana'],
      ['dabo', 'ayib'],
    ];
    for (const [a, b] of pairs) {
      const fa = bySlug.get(a);
      const fb = bySlug.get(b);
      if (fa && fb && canPair(fa, fb)) add([fa, fb]);
    }
  }
  return combos;
}

function macroError(
  totals: { calories: number; protein: number; carbs: number; fat: number },
  target: MealSplitTarget,
): number {
  const tc = Math.max(Number(target.calories) || 1, 1);
  const tp = Math.max(Number(target.protein) || 1, 10);
  const tcar = Math.max(Number(target.carbs) || 1, 10);
  const tf = Math.max(Number(target.fat) || 1, 5);
  const err =
    Math.abs(totals.calories - tc) / tc +
    0.55 * Math.abs(totals.protein - tp) / tp +
    0.25 * Math.abs(totals.carbs - tcar) / tcar +
    0.15 * Math.abs(totals.fat - tf) / tf;
  // Penalise wild overshoots so the day total stays close to the target.
  const overshoot = totals.calories / tc;
  const extra = overshoot > 1.15 ? (overshoot - 1.15) * 1.5 : overshoot < 0.8 ? (0.8 - overshoot) * 1.2 : 0;
  return err + extra;
}

function calibrateCombo(
  foods: ResolvedCuratedFood[],
  target: MealSplitTarget,
): { quantities: number[]; totals: { calories: number; protein: number; carbs: number; fat: number }; error: number } {
  const perServing = foods.map((f) => servingMacros(f));
  const bounds = foods.map((f) => quantityBounds(f));
  const totalCalAtOne = perServing.reduce((sum, m) => sum + m.calories, 0) || 1;
  let quantities = foods.map((_, i) => {
    const q = Number(target.calories || 0) / totalCalAtOne;
    return Math.min(bounds[i][1], Math.max(bounds[i][0], Number.isFinite(q) ? q : 1));
  });

  const evalQty = (qtys: number[]) => {
    let calories = 0;
    let protein = 0;
    let carbs = 0;
    let fat = 0;
    for (let i = 0; i < foods.length; i++) {
      calories += perServing[i].calories * qtys[i];
      protein += perServing[i].protein * qtys[i];
      carbs += perServing[i].carbs * qtys[i];
      fat += perServing[i].fat * qtys[i];
    }
    return { calories, protein, carbs, fat };
  };

  let totals = evalQty(quantities);
  let error = macroError(totals, target);

  for (let iter = 0; iter < 26; iter++) {
    let improved = false;
    for (let i = 0; i < foods.length; i++) {
      const [min, max] = bounds[i];
      const candidates = [
        quantities[i] - 0.5, quantities[i] - 0.25, quantities[i] - 0.1,
        quantities[i] + 0.1, quantities[i] + 0.25, quantities[i] + 0.5,
      ].filter((q) => q >= min - 1e-9 && q <= max + 1e-9);

      let bestQ = quantities[i];
      let bestErr = error;
      for (const q of candidates) {
        const next = [...quantities];
        next[i] = Math.round(q * 100) / 100;
        const nextTotals = evalQty(next);
        const nextErr = macroError(nextTotals, target);
        if (nextErr < bestErr - 1e-5) {
          bestErr = nextErr;
          bestQ = next[i];
        }
      }
      if (bestQ !== quantities[i]) {
        quantities = [...quantities];
        quantities[i] = bestQ;
        improved = true;
      }
    }
    totals = evalQty(quantities);
    error = macroError(totals, target);
    if (!improved) break;
  }

  // Keep quantities clean and recompute totals from the rounded values.
  quantities = quantities.map((q) => Math.round(q * 20) / 20); // nearest 0.05
  totals = evalQty(quantities);
  error = macroError(totals, target);
  return { quantities, totals, error };
}

function hashJitter(seed: string): number {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 2246822507);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 3266489909);
  hash ^= hash >>> 16;
  return (hash >>> 0) / 4294967296;
}

function likedSet(profile: any): Set<string> {
  const set = new Set<string>();
  if (profile?._likedFoodIds instanceof Set) {
    for (const id of profile._likedFoodIds) set.add(String(id));
  }
  const prefs = profile?.food_preferences || {};
  for (const id of Array.isArray(prefs.preferredFoodIds) ? prefs.preferredFoodIds : []) {
    set.add(String(id));
  }
  return set;
}

function scoreCombo(
  candidate: ComboCandidate,
  usage: UsageState,
  prevDay: Set<string>,
  profile: any,
  seedKey: string,
): number {
  const liked = likedSet(profile);
  const goal = lower(profile?.goal || 'maintenance');
  let score = candidate.error * 100;

  for (const food of candidate.foods) {
    const used = usage.counts[food.slug] || 0;
    score += used * 18;
    if (prevDay.has(food.slug)) score += 24;
    if (liked.has(food.slug) || liked.has(food.dbFoodId)) score -= 6;
    if (goal.includes('muscle') && (food.kind === 'protein' || food.kind === 'legume' || food.kind === 'dairy' || food.kind === 'egg')) {
      score -= 2;
    }
    if (goal.includes('fat') && (food.kind === 'vegetable' || food.kind === 'fruit' || food.kind === 'legume')) {
      score -= 1.5;
    }
  }
  // Tiny deterministic tie-breaker so regenerated plans can rotate.
  score += hashJitter(seedKey) * 1.5;
  return score;
}

export interface PlanWeeklyInput {
  dates: Date[];
  mealSplits: MealSplitTarget[];
  profile: any;
  catalog: ResolvedCuratedFood[];
  /** Stable string seed (e.g. userId + week start + regenerate counter). */
  seed: string;
}

export class CuratedPlannerService {
  /**
   * Builds a full week of twin meals. Throws a descriptive error if the user's
   * hard constraints make a same-day-unique plan impossible.
   */
  static planWeek(input: PlanWeeklyInput): PlannedDay[] {
    const { dates, mealSplits, profile, catalog, seed } = input;
    const usage: UsageState = { counts: {} };
    const days: PlannedDay[] = [];
    let prevDay = new Set<string>();
    const comboCache = new Map<string, ComboCandidate[]>();

    for (let dayIdx = 0; dayIdx < dates.length; dayIdx++) {
      const date = dates[dayIdx];
      const eligible = catalog.filter((food) => isCuratedFoodAllowed(food, profile, date));
      const slots = mealSplits
        .map((split, splitIdx) => ({
          split,
          splitIdx,
          kind: slotKindFor(split.mealType),
        }))
        .sort((a, b) => {
          // Scarce breakfast bases first, then mains, then snacks.
          const order: Record<SlotKind, number> = { breakfast: 0, main: 1, snack: 2 };
          return order[a.kind] - order[b.kind] || a.splitIdx - b.splitIdx;
        });

      const eligibleSig = eligible.map((f) => f.slug).sort().join(',');
      const getCandidates = (slotKind: SlotKind, target: MealSplitTarget) => {
        const cacheKey = `${slotKind}:${eligibleSig}:${Math.round(target.calories)}:${Math.round(target.protein)}:${Math.round(target.carbs)}:${Math.round(target.fat)}`;
        const cached = comboCache.get(cacheKey);
        if (cached) return cached;
        const combos = buildCombos(slotKind, eligible);
        const list: ComboCandidate[] = [];
        for (const foods of combos) {
          const cal = calibrateCombo(foods, target);
          list.push({
            key: foods.map((f) => f.slug).sort().join('+'),
            foods,
            error: cal.error,
            quantities: cal.quantities,
            totals: cal.totals,
          });
        }
        comboCache.set(cacheKey, list);
        return list;
      };

      const usedToday = new Set<string>();
      const chosen: Array<{ slot: typeof slots[number]; candidate: ComboCandidate }> = [];
      let nodes = 0;
      const MAX_NODES = 8000;

      const assign = (slotPosition: number): boolean => {
        if (slotPosition >= slots.length) return true;
        if (nodes++ > MAX_NODES) return false;
        const slot = slots[slotPosition];
        const candidates = getCandidates(slot.kind, slot.split)
          .filter((c) => c.foods.every((f) => !usedToday.has(f.slug)))
          .map((c) => ({
            candidate: c,
            score: scoreCombo(
              c, usage, prevDay, profile,
              `${seed}:${dayIdx}:${slot.splitIdx}:${c.key}`,
            ),
          }))
          .sort((a, b) => a.score - b.score || a.candidate.key.localeCompare(b.candidate.key))
          .slice(0, 40);

        for (const { candidate } of candidates) {
          for (const food of candidate.foods) usedToday.add(food.slug);
          chosen.push({ slot, candidate });
          if (assign(slotPosition + 1)) return true;
          chosen.pop();
          for (const food of candidate.foods) usedToday.delete(food.slug);
          if (nodes > MAX_NODES) return false;
        }
        return false;
      };

      const solved = assign(0);
      if (!solved) {
        throw new Error(
          `Cannot build a no-repeat curated meal plan for ${date.toISOString().split('T')[0]}: ` +
          'eligible curated foods are too few for the selected meals, fasting, allergy and budget rules.',
        );
      }

      // Preserve original meal order for display.
      chosen.sort((a, b) => a.slot.splitIdx - b.slot.splitIdx);
      const meals: PlannedMeal[] = chosen.map(({ slot, candidate }) => ({
        mealType: slot.split.mealType,
        items: candidate.foods.map((food, i) => {
          const qty = candidate.quantities[i];
          const totals = servingTotals(food, qty);
          return {
            food,
            slug: food.slug,
            quantity: Math.round(qty * 100) / 100,
            calories: Math.round(totals.calories),
            protein: Math.round(totals.protein * 10) / 10,
            carbs: Math.round(totals.carbs * 10) / 10,
            fat: Math.round(totals.fat * 10) / 10,
            priceEtb: Math.round(food.priceEtb * qty),
          };
        }),
      }));

      const daySlugs: string[] = [];
      for (const meal of meals) {
        for (const item of meal.items) {
          usage.counts[item.slug] = (usage.counts[item.slug] || 0) + 1;
          daySlugs.push(item.slug);
        }
      }
      prevDay = new Set(daySlugs);

      const totals = meals.reduce(
        (acc, meal) => {
          for (const item of meal.items) {
            acc.calories += item.calories;
            acc.protein += item.protein;
            acc.carbs += item.carbs;
            acc.fat += item.fat;
          }
          return acc;
        },
        { calories: 0, protein: 0, carbs: 0, fat: 0 },
      );

      days.push({
        date,
        meals,
        totals: {
          calories: Math.round(totals.calories),
          protein: Math.round(totals.protein * 10) / 10,
          carbs: Math.round(totals.carbs * 10) / 10,
          fat: Math.round(totals.fat * 10) / 10,
        },
      });
    }

    return days;
  }
}
