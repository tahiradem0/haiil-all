"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MealGenerator = void 0;
const science_formulas_1 = require("../utils/science-formulas");
class MealGenerator {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async generateDailyMeals(userId) {
        const userProfile = await this.prisma.user_profiles.findUnique({
            where: { user_id: userId },
        });
        if (!userProfile)
            throw new Error('User profile not found');
        const bmr = science_formulas_1.ScienceFormulas.calculateBMR(userProfile.weight_kg || 70, userProfile.height_cm || 170, userProfile.age || 25, userProfile.sex || 'male');
        const tdee = science_formulas_1.ScienceFormulas.calculateTDEE(bmr, parseInt(userProfile.training_days || '3'));
        const macros = science_formulas_1.ScienceFormulas.calculateMacros(tdee, userProfile.weight_kg || 70, userProfile.goal || 'maintenance');
        const allFoods = await this.prisma.foods.findMany({
            where: { is_active: true },
            include: {
                food_allergens: { include: { allergens: true } },
                food_macronutrients: true
            }
        });
        let filteredFoods = allFoods.filter(food => {
            if (userProfile.disliked_foods && userProfile.disliked_foods.length > 0) {
                if (userProfile.disliked_foods.some(df => food.name.toLowerCase().includes(df.toLowerCase()))) {
                    return false;
                }
            }
            if (userProfile.allergies && userProfile.allergies.length > 0) {
                const foodAllergenNames = food.food_allergens.map(fa => fa.allergens.name.toLowerCase());
                if (userProfile.allergies.some(a => foodAllergenNames.includes(a.toLowerCase()))) {
                    return false;
                }
            }
            if (userProfile.restrictions && userProfile.restrictions.length > 0) {
                const isVegan = userProfile.restrictions.some(r => r.toLowerCase() === 'vegan');
                if (isVegan) {
                    const nonVeganKeywords = ['chicken', 'beef', 'pork', 'milk', 'cheese', 'egg', 'fish', 'salmon', 'whey', 'meat'];
                    if (nonVeganKeywords.some(nv => food.name.toLowerCase().includes(nv)))
                        return false;
                }
            }
            return true;
        });
        if (filteredFoods.length < 5)
            filteredFoods = allFoods;
        const proteins = filteredFoods.filter(f => f.food_macronutrients && f.food_macronutrients.protein_g && f.food_macronutrients.protein_g > 15);
        const carbs = filteredFoods.filter(f => f.food_macronutrients && f.food_macronutrients.carbs_g && f.food_macronutrients.carbs_g > 20);
        const fats = filteredFoods.filter(f => f.food_macronutrients && f.food_macronutrients.fat_g && f.food_macronutrients.fat_g > 10);
        const safeSelect = (arr, fallback) => arr.length > 0 ? arr[Math.floor(Math.random() * arr.length)].name : fallback;
        return {
            dailyTargets: macros,
            meals: [
                {
                    type: 'Breakfast',
                    recipeName: 'AI Suggested Breakfast',
                    macros: {
                        calories: Math.round(macros.calories * 0.3),
                        protein: Math.round(macros.protein_g * 0.3),
                        carbs: Math.round(macros.carbs_g * 0.3),
                        fats: Math.round(macros.fat_g * 0.3)
                    },
                    ingredients: [safeSelect(carbs, 'Oats'), safeSelect(proteins, 'Whey Protein')]
                },
                {
                    type: 'Lunch',
                    recipeName: 'AI Suggested Lunch',
                    macros: {
                        calories: Math.round(macros.calories * 0.4),
                        protein: Math.round(macros.protein_g * 0.4),
                        carbs: Math.round(macros.carbs_g * 0.4),
                        fats: Math.round(macros.fat_g * 0.4)
                    },
                    ingredients: [safeSelect(proteins, 'Chicken Breast'), safeSelect(carbs, 'Rice'), 'Broccoli']
                },
                {
                    type: 'Dinner',
                    recipeName: 'AI Suggested Dinner',
                    macros: {
                        calories: Math.round(macros.calories * 0.3),
                        protein: Math.round(macros.protein_g * 0.3),
                        carbs: Math.round(macros.carbs_g * 0.3),
                        fats: Math.round(macros.fat_g * 0.3)
                    },
                    ingredients: [safeSelect(proteins, 'Salmon'), safeSelect(carbs, 'Sweet Potato')]
                }
            ]
        };
    }
}
exports.MealGenerator = MealGenerator;
//# sourceMappingURL=meal-generator.js.map