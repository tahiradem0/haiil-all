// src/modules/nutrition-ai/meal-generator.service.ts

/**
 * Realistic maximum portions per meal for common food types.
 * Prevents absurd suggestions like "6 cups of milk" or "8 eggs".
 */
export const MAX_PORTIONS: Record<string, number> = {
  // Beverages — max 2 cups per meal
  milk: 2,
  juice: 2,
  yogurt: 2,
  smoothie: 1,
  // Proteins — max 3 portions per meal
  egg: 4,
  chicken: 2,
  beef: 1.5,
  fish: 2,
  meat: 1.5,
  steak: 1.5,
  // Grains/Starches — max 3 portions
  bread: 3,
  rice: 2,
  injera: 2.5,
  pasta: 2,
  genfo: 2,
  kinche: 2,
  // Legumes
  shiro: 2,
  lentil: 2,
  bean: 2,
  azifa: 2,
};

const DEFAULT_MAX_PORTIONS = 3;

export function getMaxPortions(foodName: string): number {
  const lower = String(foodName || '').toLowerCase();
  for (const [keyword, max] of Object.entries(MAX_PORTIONS)) {
    if (lower.includes(keyword)) return max;
  }
  return DEFAULT_MAX_PORTIONS;
}

/**
 * Estimates leucine content based on protein quantity and source.
 * Animal/dairy: ~8.8-9.8% leucine | Plant: ~6.5% leucine
 */
export function estimateFoodLeucine(foodName: string, proteinGrams: number, isAnimal: boolean): number {
  const lower = String(foodName || '').toLowerCase();
  if (lower.includes('milk') || lower.includes('yogurt') || lower.includes('cheese') || lower.includes('ergo')) {
    return proteinGrams * 0.098;
  }
  if (
    isAnimal ||
    lower.includes('chicken') || lower.includes('meat') || lower.includes('beef') ||
    lower.includes('egg') || lower.includes('fish')
  ) {
    return proteinGrams * 0.088;
  }
  return proteinGrams * 0.065; // Plant base (Shiro, lentils, teff, soybeans)
}

export interface GenerateMealOptions {
  /** Deterministic seed used for controlled variety on explicit regeneration. */
  variationSeed?: number;
}

interface Totals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  leucine: number;
}

export class MealGeneratorService {
  /** Build a working meal item from a full food row. */
  static createItem(
    food: any,
    startQty = 1,
    forceMaxPortions?: number,
    isPaired = false,
    allFoods: any[] = [],
    sink?: any[],
  ): any {
    const defaultPortion = food.food_portions?.find((p: any) => p.is_default) || food.food_portions?.[0];
    const grams = defaultPortion ? defaultPortion.grams_equivalent : 100;
    const multiplier = grams / 100;
    const macros = food.food_macronutrients || { protein_g: 0, carbs_g: 0, fat_g: 0, calories_kcal: 0 };
    const foodTags = food.food_tag_map
      ? food.food_tag_map.map((t: any) => t.food_tags?.name?.toLowerCase() || '')
      : [];
    const isAnimal = !foodTags.includes('vegan') && !foodTags.includes('vegetarian');

    const isProteinSource = macros.protein_g >= 10 || (macros.protein_g / ((macros.calories_kcal / 4) || 1)) > 0.25;

    const item: any = {
      foodId: food.food_id,
      foodName: food.name,
      foodNameAm: food.name_am || food.name,
      portionName: defaultPortion ? defaultPortion.portion_name : '100g',
      portionNameAm: defaultPortion?.portion_name_am || defaultPortion?.portion_name || '100 ግ',
      priceEtb: Number(food.price_per_portion_etb || 65),
      vehicleType: food.vehicle_type || 'none',
      quantity: startQty,
      maxQuantity: forceMaxPortions ?? getMaxPortions(food.name),
      protein: macros.protein_g * multiplier,
      carbs: macros.carbs_g * multiplier,
      fat: macros.fat_g * multiplier,
      calories: macros.calories_kcal * multiplier,
      isProteinSource,
      isAnimal,
      baseGrams: grams,
      macrosPer100g: macros,
      imageUrl: food.image_url,
      pairedItems: [],
    };

    // Handle pairing rules (e.g. Injera pairs with Wot)
    if (!isPaired && food.food_interactions) {
      for (const inter of food.food_interactions) {
        if (inter.rule_type === 'pairs_with') {
          const pairedFood = allFoods.find((f) => f.food_id === inter.related_food_id);
          if (pairedFood) {
            const ratio = inter.severity_score || 1;
            const pairedItem = MealGeneratorService.createItem(
              pairedFood, startQty * ratio, 0, true, allFoods, sink,
            );
            pairedItem.pairingRatio = ratio;
            item.pairedItems.push(pairedItem);
            sink?.push(pairedItem);
          }
        }
      }
    }

    return item;
  }

  static totals(items: any[]): Totals {
    return items.reduce<Totals>((sum, item) => ({
      calories: sum.calories + item.calories * item.quantity,
      protein: sum.protein + item.protein * item.quantity,
      carbs: sum.carbs + item.carbs * item.quantity,
      fat: sum.fat + item.fat * item.quantity,
      leucine: sum.leucine + estimateFoodLeucine(
        item.foodName, item.protein * item.quantity, item.isAnimal,
      ),
    }), { calories: 0, protein: 0, carbs: 0, fat: 0, leucine: 0 });
  }

  /** Small deterministic jitter so "Regenerate" produces a genuinely different plan. */
  private static jitter(seed: number, key: string): number {
    if (!seed) return 0;
    // FNV-1a with a final avalanche, so nearby keys get well-separated values.
    let hash = 2166136261 ^ (seed >>> 0);
    for (let i = 0; i < key.length; i++) {
      hash ^= key.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    hash ^= hash >>> 16;
    hash = Math.imul(hash, 2246822507);
    hash ^= hash >>> 13;
    hash = Math.imul(hash, 3266489909);
    hash ^= hash >>> 16;
    return (hash >>> 0) / 4294967296;
  }

  private static normalizedError(totals: Totals, target: any): number {
    const cals = Math.abs(totals.calories - (target.calories || 0)) / Math.max(target.calories || 1, 1);
    const pro = Math.abs(totals.protein - (target.protein || 0)) / Math.max(target.protein || 1, 1);
    const carb = Math.abs(totals.carbs - (target.carbs || 0)) / Math.max(target.carbs || 1, 1);
    const fat = Math.abs(totals.fat - (target.fat || 0)) / Math.max(target.fat || 1, 1);
    return cals + pro * 0.7 + carb * 0.3 + fat * 0.15;
  }

  /**
   * Multi-macro calibration: choose the portion change that closes the
   * combined calorie/protein/carb/fat gap best, instead of blindly scaling
   * carbs after protein is satisfied.
   */
  static scaleToTarget(
    mealItems: any[],
    target: any,
    candidatePool: any[] = [],
    allFoods: any[] = [],
  ): void {
    let nextCandidateIdx = 0;
    let addedItems = 0;
    const maxNewItems = Math.min(2, candidatePool.length);
    let safety = 0;
    while (safety++ < 30) {
      const totals = MealGeneratorService.totals(mealItems);
      const calorieGap = Math.abs(totals.calories - target.calories);
      const proteinGap = Math.abs(totals.protein - target.protein);
      if (
        calorieGap <= Math.max(25, target.calories * 0.05) &&
        proteinGap <= Math.max(3, target.protein * 0.08) &&
        MealGeneratorService.normalizedError(totals, target) <= 0.15
      ) {
        break;
      }

      let best: { item: any; delta: number; improvement: number } | null = null;
      for (const item of mealItems) {
        for (const delta of [0.25, 0.5]) {
          if (item.quantity + delta > item.maxQuantity + 0.001) continue;
          const before = MealGeneratorService.normalizedError(totals, target);
          const after = MealGeneratorService.normalizedError({
            ...totals,
            calories: totals.calories + item.calories * delta,
            protein: totals.protein + item.protein * delta,
            carbs: totals.carbs + item.carbs * delta,
            fat: totals.fat + item.fat * delta,
          }, target);
          const improvement = before - after;
          if (improvement > 0 && (!best || improvement > best.improvement)) {
            best = { item, delta, improvement };
          }
        }
      }

      if (best) {
        best.item.quantity = Number((best.item.quantity + best.delta).toFixed(2));
        for (const paired of best.item.pairedItems || []) {
          paired.quantity = Number((paired.quantity + best.delta * (paired.pairingRatio || 1)).toFixed(2));
          paired.maxQuantity = paired.quantity;
        }
        continue;
      }

      if (addedItems < maxNewItems && nextCandidateIdx < candidatePool.length) {
        const candidate = candidatePool[nextCandidateIdx++];
        const added = MealGeneratorService.createItem(candidate, 0.5, undefined, false, allFoods, mealItems);
        mealItems.push(added);
        addedItems++;
        continue;
      }
      break;
    }

    // Protein over-shoot correction: reduce the biggest protein contributors
    // even if that lowers calories slightly (the fill loop restores energy).
    let proteinSafety = 0;
    while (
      MealGeneratorService.totals(mealItems).protein > target.protein * 1.08 &&
      proteinSafety++ < 40
    ) {
      const reducible = mealItems
        .filter((i) => i.quantity > 0.25)
        .sort((a, b) => (b.protein * b.quantity) - (a.protein * a.quantity));
      if (reducible.length === 0) break;
      reducible[0].quantity = Math.max(0.25, Number((reducible[0].quantity - 0.5).toFixed(2)));
    }

    // Fill remaining energy with the least protein-dense items available.
    let fillSafety = 0;
    while (
      MealGeneratorService.totals(mealItems).calories < target.calories * 0.95 &&
      fillSafety++ < 24
    ) {
      const fillers = mealItems
        .filter((i) => i.quantity + 0.25 <= i.maxQuantity + 0.001)
        .sort((a, b) => (a.protein / (a.calories || 1)) - (b.protein / (b.calories || 1)));
      if (fillers.length === 0) break;
      fillers[0].quantity = Number((fillers[0].quantity + 0.5).toFixed(2));
    }

    // MPS floor for main meals.
    const isMainMeal = !String(target.mealType || '').toLowerCase().includes('snack');
    if (isMainMeal && MealGeneratorService.totals(mealItems).protein < 20) {
      const pItem = mealItems
        .filter((i) => i.isProteinSource && i.quantity < i.maxQuantity)
        .sort((a, b) => b.protein - a.protein)[0];
      if (pItem) {
        pItem.quantity = Math.min(pItem.maxQuantity, Number((pItem.quantity + 0.25).toFixed(2)));
      }
    }

    // Trim an overshoot to within ~5% of the calorie target.
    let trimSafety = 0;
    while (
      MealGeneratorService.totals(mealItems).calories > target.calories * 1.05 + 10 &&
      trimSafety++ < 20
    ) {
      const reducible = mealItems.filter((i) => i.quantity > 0.25);
      if (reducible.length === 0) break;
      const highestCalItem = reducible.reduce((prev, curr) =>
        (curr.calories * curr.quantity > prev.calories * prev.quantity) ? curr : prev,
      );
      highestCalItem.quantity = Number((highestCalItem.quantity - 0.25).toFixed(2));
    }
  }

  /** Ethiopian serving rules, dedupe and output mapping. */
  static finalizeItems(mealItems: any[], target: any, allFoods: any[] = []): any[] {
    // Absorb a standalone plain Injera item into the primary stew.
    const injeraIdx = mealItems.findIndex((i) => {
      const n = String(i.foodName || '').toLowerCase().trim();
      return (n === 'injera' || n.includes('plain injera') || n.includes('injera (teff)')) &&
        !n.includes('fitfit') && !n.includes('firfir');
    });
    if (injeraIdx !== -1) {
      const injeraItem = mealItems[injeraIdx];
      const stewItem = mealItems.find((i, idx) => idx !== injeraIdx && (
        i.foodName.toLowerCase().includes('wot') || i.foodName.toLowerCase().includes('wat') ||
        i.foodName.toLowerCase().includes('tibs') || i.foodName.toLowerCase().includes('shiro') ||
        i.foodName.toLowerCase().includes('misir') || i.foodName.toLowerCase().includes('kik') ||
        i.foodName.toLowerCase().includes('bakela') || i.foodName.toLowerCase().includes('stew')
      )) || mealItems.find((_, idx) => idx !== injeraIdx);
      if (stewItem) {
        const divisor = stewItem.quantity || 1;
        stewItem.calories += (injeraItem.calories * injeraItem.quantity) / divisor;
        stewItem.protein += (injeraItem.protein * injeraItem.quantity) / divisor;
        stewItem.carbs += (injeraItem.carbs * injeraItem.quantity) / divisor;
        stewItem.fat += (injeraItem.fat * injeraItem.quantity) / divisor;
        stewItem.priceEtb = (stewItem.priceEtb || 60) + Math.round((injeraItem.priceEtb || 30) * (injeraItem.quantity || 1));
        const cleanEn = String(stewItem.foodName || '')
          .replace(/[\u1200-\u137F]+/g, '')
          .replace(/\s*\(Served with Injera\)/gi, '')
          .replace(/\s*-\s*$/g, '')
          .trim();
        const cleanAm = String(stewItem.foodNameAm || stewItem.foodName || '')
          .replace(/\s*\(ከእንጀራ ጋር[^)]*\)/gi, '')
          .replace(/\s*በእንጀራ/gi, '')
          .trim();
        stewItem.foodName = cleanEn.toLowerCase().includes('injera') ? cleanEn : `${cleanEn} (Served with Injera)`;
        stewItem.foodNameAm = cleanAm.includes('እንጀራ') ? cleanAm : `${cleanAm} (ከእንጀራ ጋር)`;
        stewItem.portionName = '1 plate (with 2 Teff Injeras)';
        stewItem.portionNameAm = '1 ሳህን (ከ2 የጤፍ እንጀራ ጋር)';
        stewItem.vehicleType = 'injera';
        mealItems.splice(injeraIdx, 1);
      }
    }

    const hasStew = mealItems.some((i) => {
      const n = String(i.foodName || '').toLowerCase();
      return ['wot', 'wat', 'tibs', 'shiro', 'misir', 'kik', 'gomen', 'siga', 'doro',
        'asa', 'bakela', 'dinich wot', 'tikil gomen', 'kitfo', 'dulet'].some((k) => n.includes(k));
    });
    const hasInjera = mealItems.some((i) => String(i.foodName || '').toLowerCase().includes('injera'));
    const hasBread = mealItems.some((i) => {
      const n = String(i.foodName || '').toLowerCase();
      return n.includes('dabo') || n.includes('bread') || n.includes('ambasha');
    });

    if (hasStew && !hasInjera) {
      const injera = allFoods.find((f) =>
        String(f.name || '').toLowerCase() === 'injera' || String(f.name || '').toLowerCase().includes('injera'),
      );
      if (injera) {
        const injeraQty = target.calories >= 800 ? 2.5 : target.calories >= 500 ? 2 : 1.5;
        const stewItem = mealItems.find((i) => {
          const n = String(i.foodName || '').toLowerCase();
          return ['wot', 'wat', 'tibs', 'shiro', 'misir', 'kik'].some((k) => n.includes(k));
        }) || mealItems[0];
        if (stewItem) {
          const im = injera.food_macronutrients || {};
          const divisor = stewItem.quantity || 1;
          stewItem.calories += ((im.calories_kcal || 145) * injeraQty) / divisor;
          stewItem.protein += ((im.protein_g || 4.5) * injeraQty) / divisor;
          stewItem.carbs += ((im.carbs_g || 30) * injeraQty) / divisor;
          stewItem.fat += ((im.fat_g || 1) * injeraQty) / divisor;
          stewItem.priceEtb = (stewItem.priceEtb || 60) + Math.round((injera.price_per_portion_etb || 30) * injeraQty);
          const cleanEn = String(stewItem.foodName || '')
            .replace(/[\u1200-\u137F]+/g, '')
            .replace(/\s*\(Served with Injera\)/gi, '')
            .replace(/\s*-\s*$/g, '')
            .trim();
          const cleanAm = String(stewItem.foodNameAm || stewItem.foodName || '')
            .replace(/\s*\(ከእንጀራ ጋር[^)]*\)/gi, '')
            .replace(/\s*በእንጀራ/gi, '')
            .trim();
          stewItem.foodName = cleanEn.toLowerCase().includes('injera') ? cleanEn : `${cleanEn} (Served with Injera)`;
          stewItem.foodNameAm = cleanAm.includes('እንጀራ') ? cleanAm : `${cleanAm} (ከእንጀራ ጋር)`;
          stewItem.portionName = '1 plate (with 2 Teff Injeras)';
          stewItem.portionNameAm = '1 ሳህን (ከ2 የጤፍ እንጀራ ጋር)';
          stewItem.vehicleType = 'injera';
        }
      }
    }

    // Egg / Ful breakfast is served with Dabo when no other staple exists.
    const eggOrFul = mealItems.some((i) => {
      const n = String(i.foodName || '').toLowerCase();
      return (n.includes('ful') || n.includes('enkulal') || n.includes('egg')) &&
        !n.includes('with 2 dabo') && !n.includes('በዳቦ');
    });
    if (eggOrFul && !hasBread && !hasInjera) {
      const item = mealItems.find((i) => {
        const n = String(i.foodName || '').toLowerCase();
        return n.includes('ful') || n.includes('enkulal') || n.includes('egg');
      });
      if (item) {
        const dabo = allFoods.find((f) =>
          String(f.name || '').toLowerCase().includes('dabo') || String(f.name || '').toLowerCase().includes('bread'),
        );
        const dm = dabo?.food_macronutrients || {};
        const divisor = item.quantity || 1;
        item.calories += ((dm.calories_kcal || 170) * 1.5) / divisor;
        item.protein += ((dm.protein_g || 6) * 1.5) / divisor;
        item.carbs += ((dm.carbs_g || 36) * 1.5) / divisor;
        item.fat += ((dm.fat_g || 1) * 1.5) / divisor;
        item.priceEtb = (item.priceEtb || 55) + 30;
        const baseEn = String(item.foodName || '')
          .replace(/[\u1200-\u137F]+/g, '')
          .replace(/\s*\(Served with 2 Dabo\)/gi, '')
          .replace(/\s*-\s*$/g, '')
          .trim();
        const baseAm = String(item.foodNameAm || item.foodName || '')
          .replace(/\s*\(ከ2 ዳቦ ጋር\)/gi, '')
          .replace(/\s*በዳቦ/gi, '')
          .trim();
        const isEgg = baseEn.toLowerCase().includes('enkulal') || baseEn.toLowerCase().includes('egg');
        item.foodName = `${baseEn || (isEgg ? 'Egg Firfir' : 'Fava Bean Breakfast')} (Served with 2 Dabo)`;
        item.foodNameAm = `${baseAm || (isEgg ? 'የእንቁላል ፍርፍር' : 'ፉል')} (ከ2 ዳቦ ጋር)`;
        item.portionName = isEgg ? '1 plate (with 2 Dabo)' : '1 bowl (with 2 Dabo)';
        item.portionNameAm = isEgg ? '1 ሳህን (ከ2 ዳቦ ጋር)' : '1 ጎድጓዳ ሳህን (ከ2 ዳቦ ጋር)';
        item.vehicleType = 'dabo';
      }
    }

    // Collapse duplicate foods (DB enforces @@unique([mealPlanId, mealType, foodId])).
    const dedupedById = new Map<string, any>();
    for (const item of mealItems) {
      const existing = dedupedById.get(String(item.foodId));
      if (existing) {
        existing.quantity = Number((existing.quantity + item.quantity).toFixed(2));
        existing.maxQuantity = Math.max(existing.maxQuantity ?? 0, existing.quantity);
      } else {
        dedupedById.set(String(item.foodId), { ...item });
      }
    }

    return Array.from(dedupedById.values()).map((item) => {
      const itemProtein = item.protein * item.quantity;
      const itemLeucine = estimateFoodLeucine(item.foodName, itemProtein, item.isAnimal);
      return {
        foodId: item.foodId,
        foodName: item.foodName,
        foodNameAm: item.foodNameAm || item.foodName,
        portionName: item.portionName,
        portionNameAm: item.portionNameAm || item.portionName,
        priceEtb: Math.round((item.priceEtb || 60) * Math.min(2, Math.max(1, item.quantity * 0.75))),
        vehicleType: item.vehicleType || 'none',
        quantity: Number(item.quantity.toFixed(1)),
        calories: Number((item.calories * item.quantity).toFixed(0)),
        protein: Number(itemProtein.toFixed(1)),
        carbs: Number((item.carbs * item.quantity).toFixed(1)),
        fat: Number((item.fat * item.quantity).toFixed(1)),
        leucineEstimate: Number(itemLeucine.toFixed(2)),
        imageUrl: item.imageUrl,
      };
    });
  }

  /**
   * Deterministic fallback / Stage 3: calibrate a list of foods chosen by an
   * external composer (e.g. DeepSeek) to the exact meal targets.
   * Any food not present in `allFoods` is ignored — no hallucinated items.
   */
  static calibrateItems(
    selected: Array<{ foodId: string; quantity?: number }>,
    target: any,
    allFoods: any[] = [],
  ): any[] {
    const byId = new Map(allFoods.map((f) => [String(f.food_id), f]));
    const mealItems: any[] = [];
    for (const choice of selected || []) {
      const food = byId.get(String(choice.foodId));
      if (!food || mealItems.some((i) => i.foodId === choice.foodId)) continue;
      const qty = Math.min(
        getMaxPortions(food.name),
        Math.max(0.25, Number(choice.quantity) || 1),
      );
      mealItems.push(MealGeneratorService.createItem(food, qty, undefined, false, allFoods, mealItems));
    }
    if (mealItems.length === 0) return [];
    MealGeneratorService.scaleToTarget(mealItems, target, [], allFoods);
    return MealGeneratorService.finalizeItems(mealItems, target, allFoods);
  }

  /**
   * Generates a single meal by combining top scoring foods to hit calorie &
   * macro targets. Uses multi-macro gap calibration, keeps realistic portion
   * caps, enforces the 20g MPS threshold and supports seed-based variety.
   */
  static generateMeal(
    mealTarget: any,
    scoredFoods: any[],
    userProfile: any,
    allFoods: any[] = [],
    options: GenerateMealOptions = {},
  ): any[] {
    const seed = Number(options.variationSeed) || 0;
    const jitterKey = (food: any) => `${seed}:${userProfile?.user_id || ''}:${mealTarget?.mealType || ''}:${food?.food_id || ''}`;

    // Categorize foods by macro role.
    const proteinFoods = scoredFoods.filter((f) => {
      const pDensity = f.food_macro_index?.protein_density;
      const pGrams = f.food_macronutrients?.protein_g || 0;
      return (pDensity && pDensity > 0.35) || pGrams >= 12;
    });
    const carbFoods = scoredFoods.filter((f) => {
      const cDensity = f.food_macro_index?.carb_density;
      const cGrams = f.food_macronutrients?.carbs_g || 0;
      const name = String(f.name || '').toLowerCase();
      return (cDensity && cDensity > 0.35) || cGrams >= 15 || name.includes('injera') ||
        name.includes('rice') || name.includes('genfo');
    });

    const compare = (a: any, b: any) =>
      ((b.aiScore || 0) + MealGeneratorService.jitter(seed, jitterKey(b))) -
      ((a.aiScore || 0) + MealGeneratorService.jitter(seed, jitterKey(a)));
    const proteins = [...proteinFoods].sort(compare);
    const carbs = [...carbFoods].sort(compare);
    const allSorted = [...scoredFoods].sort(compare);

    const candidatePool: any[] = [];
    const usedIds = new Set<string>();
    const addCandidate = (food: any) => {
      if (food && !usedIds.has(String(food.food_id))) {
        usedIds.add(String(food.food_id));
        candidatePool.push(food);
      }
    };
    if (proteins[0]) addCandidate(proteins[0]);
    if (carbs[0]) addCandidate(carbs[0]);
    // Always include a low-protein staple so the calibration pass can add
    // energy without overshooting the protein target (e.g. injera, rice, fruit).
    const lowProteinCarb = scoredFoods
      .filter((f) => {
        const macros = f.food_macronutrients || {};
        return (macros.carbs_g || 0) >= 15 && (macros.protein_g || 0) < 8;
      })
      .sort(compare)[0];
    if (lowProteinCarb) addCandidate(lowProteinCarb);
    if (proteins[1]) addCandidate(proteins[1]);
    if (carbs[1]) addCandidate(carbs[1]);
    for (const f of allSorted) {
      if (candidatePool.length >= 6) break;
      addCandidate(f);
    }
    if (candidatePool.length === 0) return [];

    const mealItems: any[] = [];
    const initialQty = mealTarget.calories < 400 ? 0.5 : 1;
    const firstItem = MealGeneratorService.createItem(
      candidatePool[0], initialQty, undefined, false, allFoods, mealItems,
    );
    mealItems.push(firstItem);

    const isBreakfast = String(mealTarget.mealType || '').toLowerCase().includes('breakfast');
    const firstLower = String(candidatePool[0]?.name || '').toLowerCase();
    const isCompleteBreakfast = isBreakfast && (
      firstLower.includes('enkulal') || firstLower.includes('egg firfir') || firstLower.includes('ful')
    );
    if (candidatePool.length > 1 && !isCompleteBreakfast && firstItem.calories * initialQty < mealTarget.calories * 0.75) {
      mealItems.push(MealGeneratorService.createItem(
        candidatePool[1], initialQty, undefined, false, allFoods, mealItems,
      ));
    }

    // Mandatory Injera pairing for Ethiopian stews, tibs and vegetable sauces.
    const hasEthiopianStew = mealItems.some((i) => {
      const n = String(i.foodName || '').toLowerCase();
      return ['wot', 'wat', 'tibs', 'shiro', 'misir', 'kik', 'gomen', 'siga', 'doro', 'asa']
        .some((k) => n.includes(k));
    });
    const hasInjera = mealItems.some((i) => String(i.foodName || '').toLowerCase().includes('injera'));
    if (hasEthiopianStew && !hasInjera) {
      const injeraFood = allFoods.find((f) => String(f.name || '').toLowerCase() === 'injera') ||
        allFoods.find((f) => String(f.name || '').toLowerCase().includes('injera'));
      if (injeraFood) {
        const injeraQty = mealTarget.calories >= 800 ? 2.5 : mealTarget.calories >= 500 ? 1.5 : 1.0;
        mealItems.push(MealGeneratorService.createItem(
          injeraFood, injeraQty, undefined, false, allFoods, mealItems,
        ));
      }
    }

    MealGeneratorService.scaleToTarget(mealItems, mealTarget, candidatePool.slice(2), allFoods);
    return MealGeneratorService.finalizeItems(mealItems, mealTarget, allFoods);
  }
}
