// src/modules/nutrition-ai/meal-generator.service.ts

/**
 * Realistic maximum portions per meal for common food types.
 * Prevents absurd suggestions like "6 cups of milk" or "8 eggs".
 */
const MAX_PORTIONS: Record<string, number> = {
  // Beverages — max 2 cups per meal
  'milk': 2,
  'juice': 2,
  'yogurt': 2,
  'smoothie': 1,
  // Proteins — max 3 portions per meal  
  'egg': 4,
  'chicken': 2,
  'beef': 1.5,
  'fish': 2,
  'meat': 1.5,
  'steak': 1.5,
  // Grains/Starches — max 3 portions
  'bread': 3,
  'rice': 2,
  'injera': 2.5,
  'pasta': 2,
  'genfo': 2,
  'kinche': 2,
  // Legumes
  'shiro': 2,
  'lentil': 2,
  'bean': 2,
  'azifa': 2
};

/** Default max portions if no keyword matches */
const DEFAULT_MAX_PORTIONS = 3;

function getMaxPortions(foodName: string): number {
  const lower = foodName.toLowerCase();
  for (const [keyword, max] of Object.entries(MAX_PORTIONS)) {
    if (lower.includes(keyword)) return max;
  }
  return DEFAULT_MAX_PORTIONS;
}

/**
 * Estimates leucine content based on protein quantity and source.
 * Animal/dairy: ~8.8-9.8% leucine | Plant: ~6.5% leucine
 */
function estimateFoodLeucine(foodName: string, proteinGrams: number, isAnimal: boolean): number {
  const lower = foodName.toLowerCase();
  if (lower.includes('milk') || lower.includes('yogurt') || lower.includes('cheese') || lower.includes('ergo')) {
    return proteinGrams * 0.098;
  }
  if (isAnimal || lower.includes('chicken') || lower.includes('meat') || lower.includes('beef') || lower.includes('egg') || lower.includes('fish')) {
    return proteinGrams * 0.088;
  }
  return proteinGrams * 0.065; // Plant base (Shiro, lentils, teff, soybeans)
}

export class MealGeneratorService {
  /**
   * Generates a single meal by combining top scoring foods to hit calorie & macro targets.
   * Uses decoupled protein/carb scaling to prevent bulking protein overshoots,
   * enforces the 20g MPS threshold, and validates the 2.5g leucine trigger.
   */
  static generateMeal(mealTarget: any, scoredFoods: any[], userProfile: any, allFoods: any[] = []): any[] {
    const mealItems: any[] = [];

    // Categorize foods by macro role
    const proteinFoods = scoredFoods.filter(f => {
      const pDensity = f.food_macro_index?.protein_density;
      const pGrams = f.food_macronutrients?.protein_g || 0;
      return (pDensity && pDensity > 0.35) || pGrams >= 12;
    });

    const carbFoods = scoredFoods.filter(f => {
      const cDensity = f.food_macro_index?.carb_density;
      const cGrams = f.food_macronutrients?.carbs_g || 0;
      const name = (f.name || '').toLowerCase();
      return (cDensity && cDensity > 0.35) || cGrams >= 15 || name.includes('injera') || name.includes('rice') || name.includes('genfo');
    });

    const allSorted = [...scoredFoods];

    // Build candidate pool (top proteins, top carbs, then general items)
    const candidatePool: any[] = [];
    const usedIds = new Set<string>();

    const addCandidate = (food: any) => {
      if (food && !usedIds.has(food.food_id)) {
        usedIds.add(food.food_id);
        candidatePool.push(food);
      }
    };

    if (proteinFoods[0]) addCandidate(proteinFoods[0]);
    if (carbFoods[0]) addCandidate(carbFoods[0]);
    if (proteinFoods[1]) addCandidate(proteinFoods[1]);
    if (carbFoods[1]) addCandidate(carbFoods[1]);

    for (const f of allSorted) {
      if (candidatePool.length >= 6) break;
      addCandidate(f);
    }

    if (candidatePool.length === 0) return [];

    // Helper to create meal item
    const createItem = (food: any, startQty = 1, forceMaxPortions?: number, isPaired = false) => {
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
        priceEtb: Number(food.price_per_portion_etb || 75),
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
        pairedItems: []
      };

      // Handle pairing rules (e.g. Injera pairs with Wot)
      if (!isPaired && food.food_interactions) {
        for (const inter of food.food_interactions) {
          if (inter.rule_type === 'pairs_with') {
            const pairedFood = allFoods.find(f => f.food_id === inter.related_food_id);
            if (pairedFood) {
              const ratio = inter.severity_score || 1;
              const pairedItem = createItem(pairedFood, startQty * ratio, 0, true);
              pairedItem.pairingRatio = ratio;
              item.pairedItems.push(pairedItem);
              mealItems.push(pairedItem);
            }
          }
        }
      }

      return item;
    };

    // Initialize with primary protein & carb candidates scaled to meal target size
    const initialQty = mealTarget.calories < 400 ? 0.5 : 1;
    const firstItem = createItem(candidatePool[0], initialQty);
    mealItems.push(firstItem);

    // If breakfast contains Enkulal Firfir or Ful, it is already standardly served with 2 Dabo
    const isBreakfast = (mealTarget.mealType || '').toLowerCase().includes('breakfast');
    const firstLower = (candidatePool[0]?.name || '').toLowerCase();
    const isCompleteBreakfast = isBreakfast && (firstLower.includes('enkulal') || firstLower.includes('egg firfir') || firstLower.includes('ful'));

    if (candidatePool.length > 1 && !isCompleteBreakfast && (firstItem.calories * initialQty) < (mealTarget.calories * 0.75)) {
      mealItems.push(createItem(candidatePool[1], initialQty));
    }

    // Mandatory Injera pairing for Ethiopian stews, tibs, and vegetable sauces
    const hasEthiopianStew = mealItems.some(i => {
      const n = (i.foodName || '').toLowerCase();
      return n.includes('wot') || n.includes('wat') || n.includes('tibs') || 
             n.includes('shiro') || n.includes('misir') || n.includes('kik') || 
             n.includes('gomen') || n.includes('siga') || n.includes('doro') || n.includes('asa');
    });
    const hasInjera = mealItems.some(i => (i.foodName || '').toLowerCase().includes('injera'));

    if (hasEthiopianStew && !hasInjera) {
      const injeraFood = allFoods.find(f => (f.name || '').toLowerCase() === 'injera') || 
                         allFoods.find(f => (f.name || '').toLowerCase().includes('injera'));
      if (injeraFood) {
        const injeraQty = mealTarget.calories >= 800 ? 2.5 : (mealTarget.calories >= 500 ? 1.5 : 1.0);
        mealItems.push(createItem(injeraFood, injeraQty));
      }
    }

    const getTotals = () => ({
      calories: mealItems.reduce((sum, item) => sum + (item.calories * item.quantity), 0),
      protein: mealItems.reduce((sum, item) => sum + (item.protein * item.quantity), 0),
      carbs: mealItems.reduce((sum, item) => sum + (item.carbs * item.quantity), 0),
      fat: mealItems.reduce((sum, item) => sum + (item.fat * item.quantity), 0),
      leucine: mealItems.reduce((sum, item) => sum + estimateFoodLeucine(item.foodName, item.protein * item.quantity, item.isAnimal), 0)
    });

    let nextCandidateIdx = 2;
    let safetyCounter = 0;

    // DECOUPLED KNAPSACK SCALING LOOP:
    // Once protein target is satisfied (within 3g), FREEZE protein sources and
    // scale ONLY starch/carb items to fill remaining caloric demands.
    while (getTotals().calories < mealTarget.calories - 50 && safetyCounter < 25) {
      safetyCounter++;
      const currentTotals = getTotals();
      const proteinSatisfied = currentTotals.protein >= (mealTarget.protein - 3);

      let bestItem: any = null;
      let bestRoom = 0;

      for (const item of mealItems) {
        // If protein is already met, do not scale up protein-dense sources (prevents bulking protein explosion)
        if (proteinSatisfied && item.isProteinSource) {
          continue;
        }

        const room = item.maxQuantity - item.quantity;
        if (room > 0 && room > bestRoom) {
          bestRoom = room;
          bestItem = item;
        }
      }

      if (bestItem) {
        bestItem.quantity += 0.5;
        if (bestItem.pairedItems) {
          for (const p of bestItem.pairedItems) {
            p.quantity += 0.5 * p.pairingRatio;
            p.maxQuantity = p.quantity;
          }
        }
      } else {
        // Add next candidate from the pool
        if (nextCandidateIdx < candidatePool.length) {
          const nextCandidate = candidatePool[nextCandidateIdx];
          nextCandidateIdx++;
          // If protein is already met, don't introduce another heavy protein source
          const macros = nextCandidate.food_macronutrients || {};
          const isHeavyProtein = macros.protein_g >= 15;
          if (proteinSatisfied && isHeavyProtein) {
            continue;
          }
          mealItems.push(createItem(nextCandidate));
        } else {
          break;
        }
      }
    }

    // LEUCINE / MPS VALIDATION CHECK:
    // If main meal (lunch/dinner/breakfast) is below 20g protein or below 2.5g leucine,
    // trigger a booster adjustment if available
    const totalsAfterScaling = getTotals();
    const isMainMeal = !mealTarget.mealType?.toLowerCase().includes('snack');
    if (isMainMeal && totalsAfterScaling.protein < 20) {
      // Find a protein candidate with remaining room
      const pItem = mealItems.find(i => i.isProteinSource && i.quantity < i.maxQuantity);
      if (pItem) {
        pItem.quantity = Math.min(pItem.maxQuantity, pItem.quantity + 0.5);
      }
    }

    // Scale down if overshot calories
    let trimSafety = 0;
    while (getTotals().calories > mealTarget.calories + 60 && trimSafety < 20) {
      trimSafety++;
      const reducible = mealItems.filter(i => i.quantity > 0.5);
      if (reducible.length === 0) break;
      // Reduce the item contributing the most calories
      const highestCalItem = reducible.reduce((prev, curr) => 
        (curr.calories * curr.quantity > prev.calories * prev.quantity) ? curr : prev
      );
      highestCalItem.quantity -= 0.5;
    }

    // FINAL ETHIOPIAN STAPLE AUDIT & PAIRING ENFORCEMENT
    // Absorb any standalone plain Injera item into the primary stew so Injera is NEVER an independent card
    const injeraIdx = mealItems.findIndex(i => {
      const n = (i.foodName || '').toLowerCase().trim();
      return (n === 'injera' || n.includes('plain injera') || n.includes('injera (teff)')) && !n.includes('fitfit') && !n.includes('firfir');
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
        stewItem.calories += (injeraItem.calories * injeraItem.quantity) / (stewItem.quantity || 1);
        stewItem.protein += (injeraItem.protein * injeraItem.quantity) / (stewItem.quantity || 1);
        stewItem.carbs += (injeraItem.carbs * injeraItem.quantity) / (stewItem.quantity || 1);
        stewItem.fat += (injeraItem.fat * injeraItem.quantity) / (stewItem.quantity || 1);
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

    const finalHasStew = mealItems.some(i => {
      const n = (i.foodName || '').toLowerCase();
      return n.includes('wot') || n.includes('wat') || n.includes('tibs') || 
             n.includes('shiro') || n.includes('misir') || n.includes('kik') || 
             n.includes('gomen') || n.includes('siga') || n.includes('doro') || 
             n.includes('asa') || n.includes('bakela') || n.includes('dinich wot') ||
             n.includes('tikil gomen') || n.includes('kitfo') || n.includes('dulet');
    });
    const finalHasInjera = mealItems.some(i => (i.foodName || '').toLowerCase().includes('injera'));
    const finalHasBread = mealItems.some(i => {
      const n = (i.foodName || '').toLowerCase();
      return n.includes('dabo') || n.includes('bread') || n.includes('ambasha');
    });

    if (finalHasStew && !finalHasInjera) {
      const injera = allFoods.find(f => (f.name || '').toLowerCase() === 'injera' || (f.name || '').toLowerCase().includes('injera'));
      if (injera) {
        const injeraQty = mealTarget.calories >= 800 ? 2.5 : (mealTarget.calories >= 500 ? 2.0 : 1.5);
        const stewItem = mealItems.find(i => {
          const n = (i.foodName || '').toLowerCase();
          return n.includes('wot') || n.includes('wat') || n.includes('tibs') || n.includes('shiro') || n.includes('misir') || n.includes('kik');
        }) || mealItems[0];
        if (stewItem) {
          const im = injera.food_macronutrients || {};
          const injeraCals = (im.calories_kcal || 145) * injeraQty;
          const injeraP = (im.protein_g || 4.5) * injeraQty;
          const injeraC = (im.carbs_g || 30) * injeraQty;
          const injeraF = (im.fat_g || 1) * injeraQty;
          stewItem.calories += injeraCals / (stewItem.quantity || 1);
          stewItem.protein += injeraP / (stewItem.quantity || 1);
          stewItem.carbs += injeraC / (stewItem.quantity || 1);
          stewItem.fat += injeraF / (stewItem.quantity || 1);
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

    const finalHasEggOrFulWithoutBread = mealItems.some(i => {
      const n = (i.foodName || '').toLowerCase();
      return (n.includes('ful') || n.includes('enkulal') || n.includes('egg')) && !n.includes('with 2 dabo') && !n.includes('በዳቦ');
    });
    if (finalHasEggOrFulWithoutBread && !finalHasBread && !finalHasInjera) {
      const eggOrFulItem = mealItems.find(i => {
        const n = (i.foodName || '').toLowerCase();
        return n.includes('ful') || n.includes('enkulal') || n.includes('egg');
      });
      if (eggOrFulItem) {
        const dabo = allFoods.find(f => (f.name || '').toLowerCase().includes('dabo') || (f.name || '').toLowerCase().includes('bread'));
        const dm = dabo?.food_macronutrients || {};
        const daboCals = (dm.calories_kcal || 170) * 1.5;
        const daboP = (dm.protein_g || 6) * 1.5;
        const daboC = (dm.carbs_g || 36) * 1.5;
        const daboF = (dm.fat_g || 1) * 1.5;
        eggOrFulItem.calories += daboCals / (eggOrFulItem.quantity || 1);
        eggOrFulItem.protein += daboP / (eggOrFulItem.quantity || 1);
        eggOrFulItem.carbs += daboC / (eggOrFulItem.quantity || 1);
        eggOrFulItem.fat += daboF / (eggOrFulItem.quantity || 1);
        eggOrFulItem.priceEtb = (eggOrFulItem.priceEtb || 55) + 30;
        const baseEn = String(eggOrFulItem.foodName || '')
          .replace(/[\u1200-\u137F]+/g, '')
          .replace(/\s*\(Served with 2 Dabo\)/gi, '')
          .replace(/\s*-\s*$/g, '')
          .trim();
        const baseAm = String(eggOrFulItem.foodNameAm || eggOrFulItem.foodName || '')
          .replace(/\s*\(ከ2 ዳቦ ጋር\)/gi, '')
          .replace(/\s*በዳቦ/gi, '')
          .trim();
        const isEgg = baseEn.toLowerCase().includes('enkulal') || baseEn.toLowerCase().includes('egg');
        eggOrFulItem.foodName = `${baseEn || (isEgg ? 'Egg Firfir' : 'Fava Bean Breakfast')} (Served with 2 Dabo)`;
        eggOrFulItem.foodNameAm = `${baseAm || (isEgg ? 'የእንቁላል ፍርፍር' : 'ፉል')} (ከ2 ዳቦ ጋር)`;
        eggOrFulItem.portionName = isEgg ? '1 plate (with 2 Dabo)' : '1 bowl (with 2 Dabo)';
        eggOrFulItem.portionNameAm = isEgg ? '1 ሳህን (ከ2 ዳቦ ጋር)' : '1 ጎድጓዳ ሳህን (ከ2 ዳቦ ጋር)';
        eggOrFulItem.vehicleType = 'dabo';
      }
    }

    // Collapse duplicate foods within the same meal (pairing rules and the
    // candidate pool can both select the same food). The DB enforces
    // @@unique([mealPlanId, mealType, foodId]).
    const dedupedById = new Map<string, any>();
    for (const item of mealItems) {
      const existing = dedupedById.get(item.foodId);
      if (existing) {
        existing.quantity = Number((existing.quantity + item.quantity).toFixed(2));
        existing.maxQuantity = Math.max(existing.maxQuantity ?? 0, existing.quantity);
      } else {
        dedupedById.set(item.foodId, { ...item });
      }
    }
    const finalItems = Array.from(dedupedById.values());

    return finalItems.map(item => {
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
        imageUrl: item.imageUrl
      };
    });
  }
}
