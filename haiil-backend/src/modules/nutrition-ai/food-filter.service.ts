// src/modules/nutrition-ai/food-filter.service.ts

export class FoodFilterService {
  /**
   * Filters out foods the user cannot eat (allergies, dislikes, diet types).
   */
  static filterEligibleFoods(allFoods: any[], userProfile: any, mealType: string): any[] {
    const { allergies = [], disliked_foods = [], restrictions = [] } = userProfile;

    return allFoods.filter(food => {
      // Must be active
      if (!food.is_active) return false;

      // Filter by meal type suitability (if it exists)
      if (food.food_meal_suitability && food.food_meal_suitability.length > 0) {
        const isSuitable = food.food_meal_suitability.some(
          (ms: any) => ms.meal_types?.name === mealType && ms.suitability_score > 20
        );
        if (!isSuitable) return false;
      }

      // Check allergies
      if (food.food_allergens && food.food_allergens.length > 0) {
        const hasAllergen = food.food_allergens.some((fa: any) =>
          allergies.includes(fa.allergens?.name?.toLowerCase())
        );
        if (hasAllergen) return false;
      }

      // Check dislikes
      if (disliked_foods.some((d: string) => d.toLowerCase() === food.name.toLowerCase())) {
        return false;
      }

      // Check tags (diet restrictions like 'vegan', 'halal')
      if (restrictions.length > 0 && food.food_tag_map) {
        // Example: If user requires 'vegan', food MUST have 'vegan' tag
        // Simplified check for now
        const foodTags = food.food_tag_map.map((t: any) => t.food_tags?.name?.toLowerCase());
        const meetsRestrictions = restrictions.every((r: string) => foodTags.includes(r.toLowerCase()));
        if (!meetsRestrictions) return false;
      }

      return true;
    });
  }

  /**
   * Scores foods out of 100 based on goals, season, and variety.
   */
  static scoreFoods(eligibleFoods: any[], userProfile: any, recentFoods: string[] = []): any[] {
    const currentMonth = new Date().getMonth() + 1; // 1-12
    const { goal, food_culture } = userProfile;

    return eligibleFoods.map(food => {
      let score = 50; // Base score

      // Goal match (e.g., muscle_gain_score)
      const goalScores = food.food_goal_scores || {};
      if (goal === 'muscle_gain') score += (goalScores.muscle_gain_score || 0) * 0.2;
      else if (goal === 'fat_loss') score += (goalScores.fat_loss_score || 0) * 0.2;

      // Cuisine match
      if (food.food_culture === food_culture || food.food_culture === 'global') {
        score += 15;
      }

      // Seasonal match
      if (food.in_season_months && food.in_season_months.includes(currentMonth)) {
        score += 10;
      }

      // Sickness logic (boost soups/soft foods if sick)
      if (userProfile.current_sickness && userProfile.current_sickness.length > 0) {
        const isSoupOrSoft = food.name.toLowerCase().includes('soup') || food.name.toLowerCase().includes('broth') || food.name.toLowerCase().includes('oatmeal') || food.name.toLowerCase().includes('tea');
        if (isSoupOrSoft) {
          score += 40; // Massive boost for sickness recovery foods
        }
      }

      // Budget logic (boost cheaper items if budget is low)
      if (userProfile.daily_budget === 'low') {
        const foodTags = food.food_tag_map ? food.food_tag_map.map((t: any) => t.food_tags?.name?.toLowerCase()) : [];
        if (foodTags.includes('cheap') || foodTags.includes('budget')) {
          score += 20;
        }
      }

      // Variety Penalty! 
      // If food was eaten recently, drastically reduce score to prevent repetition
      const recentCount = recentFoods.filter(id => id === food.food_id).length;
      if (recentCount > 0) {
        score -= (recentCount * 30); // E.g., used once = -30 points, used twice = -60 points
      }

      // Bound score between 0 and 100
      score = Math.max(0, Math.min(100, score));

      return {
        ...food,
        aiScore: score
      };
    }).sort((a, b) => b.aiScore - a.aiScore); // Sort descending
  }
}
