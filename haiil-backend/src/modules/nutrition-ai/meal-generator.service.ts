// src/modules/nutrition-ai/meal-generator.service.ts

/**
 * Realistic maximum portions per meal for common food types.
 * These prevent absurd suggestions like "6 cups of milk" or "8 eggs".
 */
const MAX_PORTIONS: Record<string, number> = {
  // Beverages — max 2 cups per meal
  'milk': 2,
  'juice': 2,
  'yogurt': 2,
  'smoothie': 1,
  // Proteins — max 3 portions per meal  
  'egg': 3,
  'chicken': 2,
  'beef': 2,
  'fish': 2,
  'meat': 2,
  // Grains/Starches — max 3 portions
  'bread': 3,
  'rice': 2,
  'injera': 2,
  'pasta': 2,
  // Legumes
  'shiro': 2,
  'lentil': 2,
  'bean': 2,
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

export class MealGeneratorService {
  /**
   * Generates a single meal by combining top scoring foods to hit the macro targets.
   * Uses realistic portion limits and distributes calories across multiple foods.
   */
  static generateMeal(mealTarget: any, scoredFoods: any[], userProfile: any, allFoods: any[] = []): any[] {
    const mealItems: any[] = [];

    // Categorize foods by macro density
    const proteinFoods = scoredFoods.filter(f => f.food_macro_index?.protein_density > 0.4);
    const carbFoods = scoredFoods.filter(f => f.food_macro_index?.carb_density > 0.4 || (!f.food_macro_index && f.name.includes('Injera')));
    const allSorted = [...scoredFoods]; // Already sorted by score from the scoring service

    // Build a pool of candidate foods (top 6 unique foods, avoiding duplicates)
    const candidatePool: any[] = [];
    const usedIds = new Set<string>();

    const addCandidate = (food: any) => {
      if (food && !usedIds.has(food.food_id)) {
        usedIds.add(food.food_id);
        candidatePool.push(food);
      }
    };

    // Add top protein, top carb, then fill from the general pool
    if (proteinFoods[0]) addCandidate(proteinFoods[0]);
    if (carbFoods[0]) addCandidate(carbFoods[0]);
    if (proteinFoods[1]) addCandidate(proteinFoods[1]);
    if (carbFoods[1]) addCandidate(carbFoods[1]);
    // Fill remaining slots from the general pool
    for (const f of allSorted) {
      if (candidatePool.length >= 6) break;
      addCandidate(f);
    }

    if (candidatePool.length === 0) return [];

    // Create meal items from candidates
    const createItem = (food: any, startQty = 1, forceMaxPortions?: number, isPaired = false) => {
      const defaultPortion = food.food_portions?.find((p: any) => p.is_default) || food.food_portions?.[0];
      const grams = defaultPortion ? defaultPortion.grams_equivalent : 100;
      const multiplier = grams / 100;
      const macros = food.food_macronutrients || { protein_g: 0, carbs_g: 0, fat_g: 0, calories_kcal: 0 };

      const item: any = {
        foodId: food.food_id,
        foodName: food.name,
        portionName: defaultPortion ? defaultPortion.portion_name : '100g',
        quantity: startQty,
        maxQuantity: forceMaxPortions ?? getMaxPortions(food.name),
        protein: macros.protein_g * multiplier,
        carbs: macros.carbs_g * multiplier,
        fat: macros.fat_g * multiplier,
        calories: macros.calories_kcal * multiplier,
        baseGrams: grams,
        macrosPer100g: macros,
        imageUrl: food.image_url,
        pairedItems: []
      };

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

    // Start by adding the first 2 candidates
    mealItems.push(createItem(candidatePool[0]));
    if (candidatePool.length > 1) {
      mealItems.push(createItem(candidatePool[1]));
    }

    const getTotals = () => ({
      calories: mealItems.reduce((sum, item) => sum + (item.calories * item.quantity), 0),
      protein: mealItems.reduce((sum, item) => sum + (item.protein * item.quantity), 0),
      carbs: mealItems.reduce((sum, item) => sum + (item.carbs * item.quantity), 0),
      fat: mealItems.reduce((sum, item) => sum + (item.fat * item.quantity), 0),
    });

    let nextCandidateIdx = 2; // Next candidate to pull from the pool
    let safetyCounter = 0;

    // Scale up to hit calorie target
    while (getTotals().calories < mealTarget.calories - 50 && safetyCounter < 20) {
      safetyCounter++;

      // Find the item with the most room to grow (furthest from its max)
      let bestItem: any = null;
      let bestRoom = 0;

      for (const item of mealItems) {
        const room = item.maxQuantity - item.quantity;
        if (room > 0 && room > bestRoom) {
          bestRoom = room;
          bestItem = item;
        }
      }

      if (bestItem) {
        // Increase by 0.5 portion
        bestItem.quantity += 0.5;
        if (bestItem.pairedItems) {
          for (const p of bestItem.pairedItems) {
            p.quantity += 0.5 * p.pairingRatio;
            p.maxQuantity = p.quantity; // keep room at 0 so it doesn't get picked directly
          }
        }
      } else {
        // All current items are at max — try adding a new food from the pool
        if (nextCandidateIdx < candidatePool.length) {
          mealItems.push(createItem(candidatePool[nextCandidateIdx]));
          nextCandidateIdx++;
        } else {
          // No more candidates; we've done our best
          break;
        }
      }
    }

    // If we overshot calories, try reducing the last-added item
    const totals = getTotals();
    if (totals.calories > mealTarget.calories + 100 && mealItems.length > 1) {
      const lastItem = mealItems[mealItems.length - 1];
      while (lastItem.quantity > 1 && getTotals().calories > mealTarget.calories + 50) {
        lastItem.quantity -= 0.5;
      }
    }

    return mealItems.map(item => ({
      foodId: item.foodId,
      foodName: item.foodName,
      portionName: item.portionName,
      quantity: Number(item.quantity.toFixed(1)),
      calories: Number((item.calories * item.quantity).toFixed(0)),
      protein: Number((item.protein * item.quantity).toFixed(1)),
      carbs: Number((item.carbs * item.quantity).toFixed(1)),
      fat: Number((item.fat * item.quantity).toFixed(1)),
      imageUrl: item.imageUrl
    }));
  }
}
