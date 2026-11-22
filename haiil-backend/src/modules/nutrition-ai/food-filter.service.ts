// src/modules/nutrition-ai/food-filter.service.ts

export class FoodFilterService {
  /**
   * Filters out foods the user cannot eat (allergies, dislikes, diet types, and cultural meal appropriateness).
   */
  static filterEligibleFoods(allFoods: any[], userProfile: any, mealType: string): any[] {
    const { allergies = [], disliked_foods = [], restrictions = [], daily_budget } = userProfile;
    const lowerMealType = mealType?.toLowerCase() || '';

    return allFoods.filter(food => {
      // Must be active
      if (!food.is_active) return false;

      const lowerName = (food.name || '').toLowerCase();
      const foodTags = food.food_tag_map
        ? food.food_tag_map.map((t: any) => t.food_tags?.name?.toLowerCase() || t.name?.toLowerCase() || '')
        : [];

      // 1. Explicit DB meal type suitability (if configured)
      if (food.food_meal_suitability && food.food_meal_suitability.length > 0) {
        const isSuitable = food.food_meal_suitability.some(
          (ms: any) => ms.meal_types?.name?.toLowerCase() === lowerMealType && ms.suitability_score > 20
        );
        if (!isSuitable) return false;
      }

      // 2. Cultural Meal-Role Separation
      // Breakfast: Exclude heavy dinner stews and raw meats; prioritize authentic breakfast foods
      if (lowerMealType === 'breakfast') {
        const stewsAndMeats = ['wot', 'wat', 'tibs', 'kurt', 'kitfo', 'dulet', 'kikil', 'siga', 'doro', 'ye-bere', 'ye-beg', 'asa '];
        const isBreakfastException = lowerName.includes('firfir') || lowerName.includes('fitfit') || lowerName.includes('enkulal');
        if (!isBreakfastException && stewsAndMeats.some(kw => lowerName.includes(kw))) return false;

        const isBfItem = [
          'kinche', 'genfo', 'chechebsa', 'ful', 'firfir', 'fitfit', 'dabo', 'bread', 'oat', 'aja',
          'egg', 'enkulal', 'milk', 'wetet', 'ergo', 'yogurt', 'ambasha', 'tea', 'shay',
          'banana', 'apple', 'orange', 'avocado', 'peanut', 'telba'
        ].some(kw => lowerName.includes(kw));
        if (!isBfItem) return false;
      }

      // Lunch & Dinner: Exclude pure morning porridges & do not place sweet fruits on hot savory stew plates
      if (lowerMealType === 'lunch' || lowerMealType === 'dinner') {
        const morningOnly = ['kinche', 'genfo', 'oatmeal', 'otmil', 'chechebsa'];
        if (morningOnly.some(kw => lowerName.includes(kw))) return false;
        const sweetFruitKeywords = ['banana', 'apple', 'orange', 'papaya', 'mango', 'watermelon'];
        const isFruit = sweetFruitKeywords.some(kw => lowerName.includes(kw)) || foodTags.includes('fruit');
        if (isFruit && !food.is_recipe) return false;
      }

      // Snack: Prioritize light foods, fruits, dairy, eggs, nuts, broths
      if (lowerMealType.includes('snack')) {
        const snackKeywords = ['apple', 'banana', 'orange', 'yogurt', 'kolo', 'nuts', 'tea', 'egg', 'avocado', 'biscuit'];
        const isSnackFriendly = 
          snackKeywords.some(kw => lowerName.includes(kw)) ||
          foodTags.includes('snack') ||
          (food.food_macronutrients && food.food_macronutrients.calories_kcal < 180);
        if (!isSnackFriendly) return false;
      }

      // 3. Allergies
      if (food.food_allergens && food.food_allergens.length > 0) {
        const hasAllergen = food.food_allergens.some((fa: any) =>
          allergies.some((a: string) => (fa.allergens?.name || '').toLowerCase().includes(a.toLowerCase()))
        );
        if (hasAllergen) return false;
      }
      if (allergies.some((a: string) => lowerName.includes(a.toLowerCase()))) {
        return false;
      }

      // 4. Disliked Foods
      if (disliked_foods.some((d: string) => lowerName.includes(d.toLowerCase()))) {
        return false;
      }

      // 5. Dietary Restrictions & Fasting (Tsom)
      const isFasting = restrictions.some((r: string) => ['fasting', 'vegan', 'plant_based'].includes(r.toLowerCase()));
      if (isFasting) {
        const nonVeganKeywords = ['chicken', 'beef', 'meat', 'tibs', 'kitfo', 'dulet', 'egg', 'milk', 'yogurt', 'cheese', 'fish', 'sega', 'doro', 'kikil', 'kurt'];
        if (nonVeganKeywords.some(kw => lowerName.includes(kw))) return false;
        if (foodTags.some((t: string) => ['meat', 'dairy', 'poultry', 'fish', 'egg'].includes(t))) return false;
      }

      if (restrictions.some((r: string) => r.toLowerCase() === 'dairy_free')) {
        const dairyKeywords = ['milk', 'yogurt', 'cheese', 'butter', 'ayib'];
        if (dairyKeywords.some(kw => lowerName.includes(kw))) return false;
      }

      if (restrictions.some((r: string) => r.toLowerCase() === 'gluten_free')) {
        const glutenKeywords = ['wheat', 'bread', 'pasta', 'barley', 'sinde', 'gebs'];
        if (glutenKeywords.some(kw => lowerName.includes(kw))) return false;
      }

      if (restrictions.some((r: string) => r.toLowerCase() === 'halal')) {
        if (lowerName.includes('pork') || lowerName.includes('bacon')) return false;
      }

      // 6. Hard Economic Filter for Low-Budget Tier
      if (daily_budget === 'low') {
        const luxuryMeats = ['kurt', 'kitfo', 'tibs', 'beef steak', 'doro wat', 'sega wat', 'key wat'];
        if (luxuryMeats.some(kw => lowerName.includes(kw))) return false;
      }

      // 7. Filter out raw cooking ingredients that are not ready-to-eat
      if (food.food_type === 'raw') {
        const readyToEat = ['banana', 'apple', 'orange', 'avocado', 'peanut', 'kolo', 'milk', 'yogurt', 'ergo', 'kurt', 'kitfo'];
        if (!readyToEat.some(kw => lowerName.includes(kw))) return false;
      }
      // Strictly ban raw whole eggs
      if (lowerName.includes('raw') && lowerName.includes('egg')) {
        return false;
      }

      return true;
    });
  }

  /**
   * Scores foods (0-100) based on ISSN science specs:
   * Goal alignment (+25), Cultural match (+15), Leucine density (+10), Fiber (+5),
   * Anti-inflammatory (+5), Seasonality (+10), Budget efficiency (+20), Variety penalty (-30).
   */
  static scoreFoods(eligibleFoods: any[], userProfile: any, recentFoods: string[] = [], mealType?: string): any[] {
    const currentMonth = new Date().getMonth() + 1; // 1-12
    const { goal, food_culture, daily_budget } = userProfile;
    const lowerMealType = (mealType || '').toLowerCase();

    return eligibleFoods.map(food => {
      let score = 50; // Base score

      const lowerName = (food.name || '').toLowerCase();
      const foodTags = food.food_tag_map
        ? food.food_tag_map.map((t: any) => t.food_tags?.name?.toLowerCase() || t.name?.toLowerCase() || '')
        : [];
      const macros = food.food_macronutrients || { protein_g: 0, fiber_g: 0, calories_kcal: 0 };
      const defaultPortionGrams = food.food_portions?.[0]?.grams_equivalent || 100;
      const portionMultiplier = defaultPortionGrams / 100;

      // 1. Goal match (Scale normalized 0-100 to +0-25 pts)
      const goalScores = food.food_goal_scores || {};
      let rawGoal = goal === 'muscle_gain' 
        ? (goalScores.muscle_gain_score || 0.5) 
        : (goalScores.fat_loss_score || 0.5);
      if (rawGoal <= 1.0 && rawGoal > 0) rawGoal *= 100; // Normalize 0.0-1.0 to 0-100
      score += (rawGoal * 0.25); // Max +25 pts

      // 2. Cultural Match (+15 pts for domestic, +5 for global)
      if (food.food_culture === food_culture) {
        score += 15;
      } else if (food.food_culture === 'global') {
        score += 5;
      }

      // 3. Leucine Density (+10 pts if portion delivers >= 1.5g leucine)
      const portionProtein = macros.protein_g * portionMultiplier;
      const isAnimal = !foodTags.includes('vegan') && !foodTags.includes('vegetarian');
      const leucineFactor = isAnimal ? 0.088 : 0.065;
      const estimatedLeucine = portionProtein * leucineFactor;
      if (estimatedLeucine >= 1.5) {
        score += 10;
      }

      // 4. Fiber Density (+5 pts if portion delivers >= 5g dietary fiber)
      const portionFiber = (macros.fiber_g || 0) * portionMultiplier;
      if (portionFiber >= 5) {
        score += 5;
      }

      // 5. Anti-Inflammatory & Micronutrient Density (+5 pts)
      const isAntiInflammatory = 
        food.food_quality_metrics?.inflammation_score > 0 ||
        foodTags.includes('anti_inflammatory') ||
        ['gomen', 'garlic', 'ginger', 'berbere', 'turmeric', 'spinach', 'tea'].some(kw => lowerName.includes(kw));
      if (isAntiInflammatory) {
        score += 5;
      }

      // 6. Seasonal Match (+10 pts)
      if (food.in_season_months && food.in_season_months.includes(currentMonth)) {
        score += 10;
      }

      // 7. Sickness Boost (+40 pts for healing foods)
      if (userProfile.current_sickness && userProfile.current_sickness.length > 0) {
        const isHealing = ['soup', 'broth', 'oatmeal', 'tea', 'genfo', 'porridge'].some(kw => lowerName.includes(kw));
        if (isHealing) score += 40;
      }

      // 8. Economic Efficiency Boost (ETB Protection)
      if (daily_budget === 'low') {
        const cheapProteinStaples = ['shiro', 'misir', 'kik', 'egg', 'soybean', 'bean', 'fava', 'nifro', 'injera', 'dabo'];
        if (cheapProteinStaples.some(s => lowerName.includes(s))) {
          score += 25; // Massive priority for high protein-per-Birr champions
        }
      } else if (daily_budget === 'medium') {
        const balancedStaples = ['shiro', 'misir', 'egg', 'fish', 'chicken', 'injera'];
        if (balancedStaples.some(s => lowerName.includes(s))) {
          score += 10;
        }
      }

      // 8b. Circadian & Cultural Meal-Role Timing Boost
      if (lowerMealType === 'breakfast') {
        const breakfastStaples = ['egg', 'enkulal', 'kinche', 'genfo', 'chechebsa', 'firfir', 'fitfit', 'ful', 'dabo', 'bread', 'oat', 'aja', 'milk', 'wetet', 'yogurt'];
        if (breakfastStaples.some(kw => lowerName.includes(kw))) score += 30;
      } else if (lowerMealType === 'lunch') {
        const lunchStaples = ['wot', 'wat', 'tibs', 'shiro', 'misir', 'kik', 'doro', 'siga', 'injera', 'rice'];
        if (lunchStaples.some(kw => lowerName.includes(kw))) score += 20;
      } else if (lowerMealType === 'dinner') {
        const dinnerStaples = ['shiro', 'gomen', 'salata', 'fish', 'asa', 'misir', 'injera', 'soup'];
        if (dinnerStaples.some(kw => lowerName.includes(kw))) score += 20;
      }

      // 9. Variety Penalty (-30 pts per recent occurrence to prevent meal fatigue)
      const recentCount = recentFoods.filter(id => id === food.food_id || id === food.name).length;
      if (recentCount > 0) {
        score -= (recentCount * 30);
      }

      // Clamped between 0 and 100
      score = Math.max(0, Math.min(100, score));

      return {
        ...food,
        aiScore: Math.round(score)
      };
    }).sort((a, b) => b.aiScore - a.aiScore); // Sort descending
  }
}
