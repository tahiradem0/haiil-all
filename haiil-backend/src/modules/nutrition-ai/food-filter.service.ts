// src/modules/nutrition-ai/food-filter.service.ts
import { CalculatorService } from './calculator.service';

export class FoodFilterService {
  private static extractTags(food: any): string[] {
    if (!Array.isArray(food?.food_tag_map)) return [];
    return food.food_tag_map
      .map((t: any) => String(t?.food_tags?.name || t?.name || '').toLowerCase().trim())
      .filter(Boolean);
  }

  private static matchesCategoryPreference(food: any, prefKey: string): boolean {
    const lowerName = String(food?.name || '').toLowerCase();
    const catLower = String(food?.category_name || '').toLowerCase();
    const tags = this.extractTags(food);
    switch (prefKey) {
      case 'stews':
        return ['wot', 'wat', 'alicha', 'shiro', 'misir', 'kik', 'minchet', 'bozena', 'beyaynetu'].some(k => lowerName.includes(k));
      case 'tibs_grill':
        return ['tibs', 'kitfo', 'dulet', 'steak', 'chicken', 'grilled', 'qanta', 'kurt', 'kikil', 'roast'].some(k => lowerName.includes(k));
      case 'breakfast_porridge':
        return ['kinche', 'genfo', 'bula', 'chechebsa', 'firfir', 'fitfit', 'oat', 'dabo', 'ambasha', 'ful'].some(k => lowerName.includes(k));
      case 'legumes_fasting':
        return ['shiro', 'misir', 'kik', 'azifa', 'ful', 'lentil', 'chickpea', 'fava', 'soy', 'lupin', 'gibto', 'beyaynetu', 'shimbra'].some(k => lowerName.includes(k)) || tags.includes('vegan');
      case 'dairy_eggs':
        return ['egg', 'enkulal', 'milk', 'wetet', 'yogurt', 'ergo', 'ayib', 'cheese'].some(k => lowerName.includes(k)) || catLower.includes('dairy') || catLower.includes('egg');
      case 'fish':
        return ['fish', 'asa', 'tilapia', 'perch', 'catfish', 'barbus', 'sardine', 'trout', 'salmon'].some(k => lowerName.includes(k)) || catLower.includes('fish');
      case 'greens_salads':
        return ['gomen', 'tikil', 'cabbage', 'fosolia', 'salata', 'salad', 'spinach', 'key sir', 'beet', 'kosta'].some(k => lowerName.includes(k)) || catLower.includes('vegetable');
      case 'fruits_smoothies':
        return ['banana', 'mango', 'avocado', 'apple', 'orange', 'papaya', 'smoothie', 'juice', 'shake'].some(k => lowerName.includes(k)) || catLower.includes('fruit');
      case 'grains_kolo':
        return ['kolo', 'nifro', 'injera', 'teff', 'barley', 'quinoa', 'rice', 'pasta'].some(k => lowerName.includes(k)) || catLower.includes('grain');
      default:
        return lowerName.includes(prefKey.toLowerCase()) || catLower.includes(prefKey.toLowerCase());
    }
  }

  /**
   * Filters out foods the user cannot eat (allergies, dislikes, fasting/religious restrictions, economic tier, and meal appropriateness).
   */
  static filterEligibleFoods(allFoods: any[], userProfile: any, mealType: string, targetDate?: Date): any[] {
    const {
      allergies = [],
      disliked_foods = [],
      restrictions = [],
      daily_budget,
      _dislikedFoodIds,
    } = userProfile;
    const lowerMealType = (mealType || '').toLowerCase();
    const isSnackMeal = lowerMealType.includes('snack');
    const canonicalDate = targetDate || new Date();
    const dow = canonicalDate.getUTCDay(); // 3 = Wed, 5 = Fri
    const rLower = (Array.isArray(restrictions) ? restrictions : []).map((r: any) => String(r || '').toLowerCase().trim());

    const isStrictVegan = rLower.some((r: string) =>
      ['vegan', 'strict_vegan', 'plant_based', 'vegetarian_strict', 'hudadi'].some(k => r.includes(k)),
    );
    const hasWedFriTsom = rLower.some((r: string) => r.includes('fasting') || r.includes('tsom'));
    const isFastingDay = isStrictVegan || (hasWedFriTsom && (dow === 3 || dow === 5));

    return allFoods.filter(food => {
      if (!food.is_active) return false;

      const foodType = String(food.food_type || '').toLowerCase();
      if (['ingredient', 'spice', 'condiment'].includes(foodType)) return false;

      const lowerName = String(food.name || '').toLowerCase();
      const lowerAm = String(food.name_am || '').toLowerCase();
      const foodTags = this.extractTags(food);

      // Explicit user feedback dislike (ID + name match)
      if (_dislikedFoodIds instanceof Set && _dislikedFoodIds.has(food.food_id)) {
        return false;
      }
      if (
        Array.isArray(disliked_foods) &&
        disliked_foods.some((d: string) => {
          const dl = String(d || '').toLowerCase().trim();
          return dl.length > 0 && (lowerName.includes(dl) || lowerAm.includes(dl));
        })
      ) {
        return false;
      }

      // 1. DB Meal Type Suitability check
      if (Array.isArray(food.food_meal_suitability) && food.food_meal_suitability.length > 0) {
        const suitNames = food.food_meal_suitability
          .filter((ms: any) => (ms.suitability_score ?? 50) > 20)
          .map((ms: any) => String(ms.meal_types?.name || '').toLowerCase());
        if (suitNames.length > 0) {
          const matchesMeal = suitNames.some((sn: string) => {
            if (sn === lowerMealType || sn === 'any') return true;
            if (isSnackMeal && sn.includes('snack')) return true;
            if ((lowerMealType === 'lunch' || lowerMealType === 'dinner') && (sn === 'lunch' || sn === 'dinner')) return true;
            return false;
          });
          if (!matchesMeal) return false;
        }
      }

      // 2. Cultural Meal-Role Separation
      if (lowerMealType === 'breakfast') {
        const stewsAndMeats = ['wot', 'wat', 'tibs', 'kurt', 'kitfo', 'dulet', 'kikil', 'siga', 'doro', 'ye-bere', 'ye-beg', 'beyaynetu', 'minchet', 'shekla', 'asa '];
        const isBreakfastException = lowerName.includes('firfir') || lowerName.includes('fitfit') || lowerName.includes('enkulal');
        if (!isBreakfastException && stewsAndMeats.some(kw => lowerName.includes(kw))) return false;

        const isBfItem = [
          'kinche', 'genfo', 'bula', 'atmit', 'chechebsa', 'kitta', 'ful', 'firfir', 'fitfit', 'dabo', 'bread', 'oat', 'aja',
          'egg', 'enkulal', 'milk', 'wetet', 'ergo', 'yogurt', 'ambasha', 'tea', 'shay',
          'banana', 'apple', 'orange', 'avocado', 'mango', 'papaya', 'peanut', 'telba', 'smoothie'
        ].some(kw => lowerName.includes(kw)) || food.meal_type === 'breakfast';
        if (!isBfItem) return false;
      }

      if (lowerMealType === 'lunch' || lowerMealType === 'dinner') {
        const morningOnly = ['kinche', 'genfo', 'bula', 'atmit', 'oatmeal', 'otmil', 'chechebsa'];
        if (morningOnly.some(kw => lowerName.includes(kw))) return false;
        const sweetFruitKeywords = ['banana', 'apple', 'orange', 'papaya', 'mango', 'watermelon', 'strawberry'];
        const isFruit = sweetFruitKeywords.some(kw => lowerName.includes(kw)) || foodTags.includes('fruit');
        if (isFruit && !food.is_recipe) return false;
      }

      if (isSnackMeal) {
        const snackKeywords = ['apple', 'banana', 'orange', 'mango', 'papaya', 'yogurt', 'ergo', 'kolo', 'lupin', 'gibto', 'nifro', 'soybean', 'nut', 'peanut', 'tea', 'egg', 'avocado', 'smoothie', 'shake', 'biscuit', 'milk'];
        const isSnackFriendly =
          snackKeywords.some(kw => lowerName.includes(kw)) ||
          food.meal_type === 'snack' ||
          foodTags.includes('snack') ||
          (food.food_macronutrients && food.food_macronutrients.calories_kcal < 190 && !lowerName.includes('wot') && !lowerName.includes('tibs'));
        if (!isSnackFriendly) return false;
      }

      // 3. Allergies (hydrated allergens table + name safety)
      if (Array.isArray(food.food_allergens) && food.food_allergens.length > 0) {
        const hasAllergen = food.food_allergens.some((fa: any) =>
          allergies.some((a: string) => {
            const al = String(a || '').toLowerCase().trim();
            return al && String(fa.allergens?.name || '').toLowerCase().includes(al);
          }),
        );
        if (hasAllergen) return false;
      }
      if (allergies.some((a: string) => {
        const al = String(a || '').toLowerCase().trim();
        return al && lowerName.includes(al);
      })) {
        return false;
      }

      // 4. Dietary Restrictions & Fasting (Tsom Wed/Fri + Strict Vegan)
      if (isFastingDay) {
        const nonVeganKeywords = [
          'chicken', 'beef', 'lamb', 'mutton', 'goat', 'meat', 'tibs', 'kitfo', 'dulet',
          'egg', 'enkulal', 'milk', 'wetet', 'yogurt', 'ergo', 'cheese', 'ayib',
          'fish', 'asa', 'tilapia', 'perch', 'catfish', 'sardine', 'trout', 'salmon',
          'sega', 'siga', 'doro', 'kikil', 'kurt', 'qanta', 'bozena', 'minchet', 'kibe', 'butter'
        ];
        if (nonVeganKeywords.some(kw => lowerName.includes(kw))) return false;
        if (foodTags.some((t: string) => ['meat', 'dairy', 'poultry', 'fish', 'egg'].includes(t))) return false;
        if (Array.isArray(food.food_allergens) && food.food_allergens.some((fa: any) =>
          ['milk', 'egg', 'fish', 'shellfish'].includes(String(fa.allergens?.name || '').toLowerCase()),
        )) {
          return false;
        }
      }

      if (rLower.some((r: string) => r === 'dairy_free' || r.includes('lactose'))) {
        const dairyKeywords = ['milk', 'wetet', 'yogurt', 'ergo', 'cheese', 'ayib', 'butter', 'kibe'];
        if (dairyKeywords.some(kw => lowerName.includes(kw))) return false;
        if (Array.isArray(food.food_allergens) && food.food_allergens.some((fa: any) => String(fa.allergens?.name || '').toLowerCase() === 'milk')) {
          return false;
        }
      }

      if (rLower.some((r: string) => r === 'gluten_free' || r.includes('celiac'))) {
        if (!foodTags.includes('gluten_free')) {
          const glutenKeywords = ['wheat', 'bread', 'dabo', 'pasta', 'barley', 'sinde', 'gebs', 'kinche', 'chechebsa', 'ambasha'];
          if (glutenKeywords.some(kw => lowerName.includes(kw))) return false;
        }
      }

      if (rLower.some((r: string) => r === 'halal')) {
        const nonHalalWord = /\b(pork|bacon|ham|lard|prosciutto|chorizo|pepperoni)\b/.test(lowerName);
        if (nonHalalWord || lowerName.includes('አሳማ') || lowerAm.includes('አሳማ')) {
          return false;
        }
        if (foodTags.some((t: string) => ['non_halal', 'non-halal', 'pork'].includes(t))) {
          return false;
        }
      }

      // 5. Ethiopian Economic Tier & ETB Price Filter
      const portionPrice = Number(food.price_per_portion_etb || 0);
      const budgetTier = String(food.budget_tier || '').toLowerCase();
      if (daily_budget === 'low') {
        if (budgetTier === 'high' || portionPrice > 160) return false;
        const luxuryMeats = ['kurt', 'kitfo', 'tibs', 'beef steak', 'doro wot', 'sega wot', 'key wot', 'minchet'];
        if (luxuryMeats.some(kw => lowerName.includes(kw))) return false;
      } else if (daily_budget === 'medium') {
        if (portionPrice > 360) return false;
      }

      // 6. Filter out raw cooking ingredients not meant to eat as-is
      if (foodType === 'raw') {
        const readyToEat = [
          'banana', 'apple', 'orange', 'mango', 'papaya', 'avocado', 'peanut',
          'kolo', 'lupin', 'soybean', 'milk', 'wetet', 'yogurt', 'ergo', 'ayib',
          'cheese', 'kurt', 'kitfo', 'fish', 'asa', 'tilapia', 'perch', 'catfish', 'trout', 'barbus'
        ];
        if (!readyToEat.some(kw => lowerName.includes(kw))) return false;
      }
      if (lowerName.includes('raw') && lowerName.includes('egg')) return false;

      return true;
    });
  }

  /**
   * Scores eligible foods using:
   * - Goal alignment (+0..25, normalised from mixed 0-1 / 0-100 source scales)
   * - User like history (+24), inferred swap preferences (+/-8..10) & food_preferences (spiceLevel, mealStyle, favoriteCategories)
   * - Micronutrient richness & nutrient density (+0..25)
   * - Leucine trigger & fiber density (+15)
   * - Economic protein-per-Birr efficiency (+0..30)
   * - Cultural meal fit, seasonality & sickness healing (+40)
   * - Variety penalty (-28 per recent repeat)
   */
  static scoreFoods(eligibleFoods: any[], userProfile: any, recentFoods: string[] = [], mealType?: string): any[] {
    const currentMonth = new Date().getMonth() + 1;
    const {
      goal = 'maintenance',
      food_culture = 'ethiopian',
      daily_budget = 'medium',
      current_sickness = [],
      _likedFoodIds,
      food_preferences = {},
    } = userProfile;
    const lowerMealType = (mealType || '').toLowerCase();
    const prefs: any = (food_preferences && typeof food_preferences === 'object') ? food_preferences : {};

    return eligibleFoods.map(food => {
      let score = 40;

      const lowerName = String(food.name || '').toLowerCase();
      const foodTags = this.extractTags(food);
      const macros = food.food_macronutrients || { protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0, calories_kcal: 0 };
      const defaultPortionGrams = food.food_portions?.find((p: any) => p.is_default)?.grams_equivalent || food.food_portions?.[0]?.grams_equivalent || 100;
      const portionMultiplier = defaultPortionGrams / 100;

      // 1. Goal Match (+0..25)
      const goalScores = food.food_goal_scores || {};
      const rawGoal = goal === 'muscle_gain'
        ? (goalScores.muscle_gain_score ?? 55)
        : goal === 'endurance'
          ? (goalScores.endurance_score ?? 55)
          : (goalScores.fat_loss_score ?? 55);
      // Historic rows use both 0-1 and 0-100 scales; normalise before weighting.
      score += CalculatorService.normalizeGoalScore(rawGoal) * 0.25;

      // 2. Explicit User Like Bonus (+24)
      if (_likedFoodIds instanceof Set && _likedFoodIds.has(food.food_id)) {
        score += 24;
      }

      // 2b. Soft preferences inferred from swaps / meal completion (cold start).
      const preferredIds = Array.isArray(prefs.preferredFoodIds)
        ? prefs.preferredFoodIds.map(String)
        : [];
      const avoidedIds = Array.isArray(prefs.avoidFoodIds)
        ? prefs.avoidFoodIds.map(String)
        : [];
      if (preferredIds.includes(String(food.food_id))) score += 8;
      if (avoidedIds.includes(String(food.food_id))) score -= 10;

      // 3. Explicit User Food Preferences (spiceLevel, mealStyle, favoriteCategories)
      const foodSpice = String(food.spice_level || 'mild').toLowerCase();
      if (prefs.spiceLevel && prefs.spiceLevel !== 'any') {
        const wantedSpice = String(prefs.spiceLevel).toLowerCase();
        if (foodSpice === wantedSpice) {
          score += 15;
        } else if (wantedSpice === 'mild' && foodSpice === 'spicy') {
          score -= 28;
        } else if (wantedSpice === 'spicy' && foodSpice === 'mild') {
          score -= 8;
        }
      }

      if (prefs.mealStyle && prefs.mealStyle !== 'balanced') {
        const wantedStyle = String(prefs.mealStyle).toLowerCase();
        if (wantedStyle === 'traditional') {
          if (food.food_culture === 'ethiopian' || food.vehicle_type === 'injera') score += 16;
          else score -= 6;
        } else if (wantedStyle === 'modern') {
          const isModernFit = ['smoothie', 'oat', 'grilled', 'salad', 'fish', 'fillet', 'yogurt', 'egg', 'soybean', 'lupin', 'avocado'].some(k => lowerName.includes(k)) || food.food_culture === 'global';
          if (isModernFit) score += 16;
        }
      }

      if (Array.isArray(prefs.favoriteCategories) && prefs.favoriteCategories.length > 0) {
        const matchedCat = prefs.favoriteCategories.some((catKey: string) => this.matchesCategoryPreference(food, catKey));
        if (matchedCat) score += 20;
      }

      // 4. Ethiopian Cultural Alignment (+14 domestic, +4 global)
      if (food.food_culture === 'ethiopian' || food.food_culture === food_culture) {
        score += 14;
      } else if (food.food_culture === 'global') {
        score += 4;
      }

      // 5. Leucine & Fiber Thresholds (+15)
      const portionProtein = (macros.protein_g || 0) * portionMultiplier;
      const isAnimal = !foodTags.includes('vegan') && !foodTags.includes('vegetarian');
      const estimatedLeucine = portionProtein * (isAnimal ? 0.088 : 0.065);
      if (estimatedLeucine >= 1.5) score += 10;
      const portionFiber = (macros.fiber_g || 0) * portionMultiplier;
      if (portionFiber >= 5) score += 5;

      // 6. Micronutrient Density & Quality Metrics (+0..24)
      const micro = food.food_micronutrients || {};
      const microIndex = Math.min(
        1,
        (
          Math.min(1, Number(micro.iron_mg || 0) / 8) +
          Math.min(1, Number(micro.calcium_mg || 0) / 300) +
          Math.min(1, Number(micro.potassium_mg || 0) / 800) +
          Math.min(1, Number(micro.magnesium_mg || 0) / 100) +
          Math.min(1, Number(micro.zinc_mg || 0) / 4) +
          Math.min(1, Number(micro.vitamin_c_mg || 0) / 40) +
          Math.min(1, Number(micro.vitamin_a_mcg || 0) / 300) +
          Math.min(1, Number(micro.folate_mcg || 0) / 120)
        ) / 5,
      );
      score += microIndex * 14;

      const quality = food.food_quality_metrics || {};
      if (quality.nutrient_density_score) score += Math.min(10, Number(quality.nutrient_density_score) * 0.1);
      if (quality.satiety_score) score += Math.min(6, Number(quality.satiety_score) * 0.06);
      if ((quality.inflammation_score || 0) > 0 || foodTags.includes('anti_inflammatory')) score += 4;

      // 7. Seasonality (+6)
      if (Array.isArray(food.in_season_months) && food.in_season_months.includes(currentMonth)) {
        score += 6;
      }

      // 8. Sickness Support (+38 healing, -30 irritating for stomach/nausea)
      if (Array.isArray(current_sickness) && current_sickness.length > 0) {
        const sickStr = current_sickness.map((s: any) => String(s).toLowerCase()).join(' ');
        const isHealing = ['soup', 'broth', 'bula', 'atmit', 'oatmeal', 'tea', 'genfo', 'porridge', 'kikil', 'ginger', 'garlic', 'lemon', 'honey', 'gomen'].some(kw => lowerName.includes(kw)) || foodTags.includes('easy_digest');
        if (isHealing) score += 38;
        if ((sickStr.includes('stomach') || sickStr.includes('nausea')) && (foodSpice === 'spicy' || lowerName.includes('kitfo') || lowerName.includes('kurt'))) {
          score -= 30;
        }
      }

      // 9. Real ETB Economic Efficiency
      const priceEtb = Number(food.price_per_portion_etb || 75);
      const proteinPerBirr = portionProtein / Math.max(priceEtb, 25);
      if (daily_budget === 'low') {
        if (priceEtb <= 95 || food.budget_tier === 'low') score += 20;
        score += Math.min(15, proteinPerBirr * 35);
      } else if (daily_budget === 'medium') {
        if (priceEtb <= 220) score += 12;
        score += Math.min(10, proteinPerBirr * 25);
      } else if (daily_budget === 'high' && portionProtein >= 20) {
        score += 10;
      }

      // 10. Circadian & Cultural Meal Timing Boost
      if (lowerMealType === 'breakfast') {
        if (['egg', 'enkulal', 'kinche', 'genfo', 'bula', 'atmit', 'chechebsa', 'firfir', 'fitfit', 'ful', 'dabo', 'bread', 'oat', 'aja', 'milk', 'wetet', 'yogurt', 'ergo'].some(kw => lowerName.includes(kw))) {
          score += 22;
        }
      } else if (lowerMealType === 'lunch') {
        if (['wot', 'wat', 'tibs', 'shiro', 'misir', 'kik', 'doro', 'siga', 'beyaynetu', 'minchet', 'gomen', 'asa', 'fish'].some(kw => lowerName.includes(kw))) {
          score += 18;
        }
      } else if (lowerMealType === 'dinner') {
        if (['shiro', 'gomen', 'salata', 'fish', 'asa', 'misir', 'kik', 'azifa', 'fosolia', 'tibs', 'soup', 'kikil'].some(kw => lowerName.includes(kw))) {
          score += 18;
        }
      } else if (lowerMealType.includes('snack')) {
        if (['kolo', 'lupin', 'gibto', 'soybean', 'nifro', 'ergo', 'yogurt', 'avocado', 'mango', 'banana', 'smoothie'].some(kw => lowerName.includes(kw))) {
          score += 18;
        }
      }

      // 11. Variety Penalty
      const recentCount = recentFoods.filter(id => id === food.food_id || id === food.name).length;
      if (recentCount > 0) {
        score -= recentCount * 28;
      }

      score = Math.max(0, Math.min(120, score));
      return {
        ...food,
        aiScore: Math.round(score),
      };
    }).sort((a, b) => b.aiScore - a.aiScore);
  }
}
