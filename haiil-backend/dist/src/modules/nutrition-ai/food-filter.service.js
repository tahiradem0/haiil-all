"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FoodFilterService = void 0;
class FoodFilterService {
    static filterEligibleFoods(allFoods, userProfile, mealType) {
        const { allergies = [], disliked_foods = [], restrictions = [] } = userProfile;
        return allFoods.filter(food => {
            if (!food.is_active)
                return false;
            if (food.food_meal_suitability && food.food_meal_suitability.length > 0) {
                const isSuitable = food.food_meal_suitability.some((ms) => ms.meal_types?.name === mealType && ms.suitability_score > 20);
                if (!isSuitable)
                    return false;
            }
            if (food.food_allergens && food.food_allergens.length > 0) {
                const hasAllergen = food.food_allergens.some((fa) => allergies.includes(fa.allergens?.name?.toLowerCase()));
                if (hasAllergen)
                    return false;
            }
            if (disliked_foods.some((d) => d.toLowerCase() === food.name.toLowerCase())) {
                return false;
            }
            if (restrictions.length > 0 && food.food_tag_map) {
                const foodTags = food.food_tag_map.map((t) => t.food_tags?.name?.toLowerCase());
                const meetsRestrictions = restrictions.every((r) => foodTags.includes(r.toLowerCase()));
                if (!meetsRestrictions)
                    return false;
            }
            return true;
        });
    }
    static scoreFoods(eligibleFoods, userProfile, recentFoods = []) {
        const currentMonth = new Date().getMonth() + 1;
        const { goal, food_culture } = userProfile;
        return eligibleFoods.map(food => {
            let score = 50;
            const goalScores = food.food_goal_scores || {};
            if (goal === 'muscle_gain')
                score += (goalScores.muscle_gain_score || 0) * 0.2;
            else if (goal === 'fat_loss')
                score += (goalScores.fat_loss_score || 0) * 0.2;
            if (food.food_culture === food_culture || food.food_culture === 'global') {
                score += 15;
            }
            if (food.in_season_months && food.in_season_months.includes(currentMonth)) {
                score += 10;
            }
            if (userProfile.current_sickness && userProfile.current_sickness.length > 0) {
                const isSoupOrSoft = food.name.toLowerCase().includes('soup') || food.name.toLowerCase().includes('broth') || food.name.toLowerCase().includes('oatmeal') || food.name.toLowerCase().includes('tea');
                if (isSoupOrSoft) {
                    score += 40;
                }
            }
            if (userProfile.daily_budget === 'low') {
                const foodTags = food.food_tag_map ? food.food_tag_map.map((t) => t.food_tags?.name?.toLowerCase()) : [];
                if (foodTags.includes('cheap') || foodTags.includes('budget')) {
                    score += 20;
                }
            }
            const recentCount = recentFoods.filter(id => id === food.food_id).length;
            if (recentCount > 0) {
                score -= (recentCount * 30);
            }
            score = Math.max(0, Math.min(100, score));
            return {
                ...food,
                aiScore: score
            };
        }).sort((a, b) => b.aiScore - a.aiScore);
    }
}
exports.FoodFilterService = FoodFilterService;
//# sourceMappingURL=food-filter.service.js.map