"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CalculatorService = void 0;
class CalculatorService {
    static calculateBMR(weightKg, heightCm, age, sex) {
        let bmr = (10 * weightKg) + (6.25 * heightCm) - (5 * age);
        if (sex.toLowerCase() === 'male') {
            bmr += 5;
        }
        else {
            bmr -= 161;
        }
        return bmr;
    }
    static calculateTDEE(bmr, fitnessLevel) {
        let multiplier = 1.2;
        if (fitnessLevel >= 3 && fitnessLevel <= 4)
            multiplier = 1.375;
        else if (fitnessLevel >= 5 && fitnessLevel <= 6)
            multiplier = 1.55;
        else if (fitnessLevel >= 7 && fitnessLevel <= 8)
            multiplier = 1.725;
        else if (fitnessLevel >= 9)
            multiplier = 1.9;
        return bmr * multiplier;
    }
    static adjustCaloriesForGoal(tdee, goal) {
        switch (goal?.toLowerCase()) {
            case 'fat_loss':
                return tdee - 500;
            case 'muscle_gain':
                return tdee + 300;
            case 'maintenance':
            default:
                return tdee;
        }
    }
    static calculateDailyMacros(calories, weightKg, goal) {
        let proteinMultiplier = 1.8;
        let fatPercentage = 0.25;
        if (goal?.toLowerCase() === 'muscle_gain') {
            proteinMultiplier = 2.2;
        }
        else if (goal?.toLowerCase() === 'fat_loss') {
            proteinMultiplier = 2.4;
            fatPercentage = 0.3;
        }
        const proteinGrams = weightKg * proteinMultiplier;
        const proteinCalories = proteinGrams * 4;
        const fatCalories = calories * fatPercentage;
        const fatGrams = fatCalories / 9;
        const remainingCalories = calories - proteinCalories - fatCalories;
        const carbGrams = Math.max(0, remainingCalories / 4);
        return { calories,
            protein: Math.round(proteinGrams),
            carbs: Math.round(carbGrams),
            fat: Math.round(fatGrams)
        };
    }
    static calculateMealSplits(totalCalories, macros, mealsPerDayStr) {
        const mealsPerDay = parseInt(mealsPerDayStr) || 3;
        let splits = [];
        if (mealsPerDay === 3) {
            splits = [
                { type: 'breakfast', pct: 0.3 },
                { type: 'lunch', pct: 0.4 },
                { type: 'dinner', pct: 0.3 }
            ];
        }
        else if (mealsPerDay === 4) {
            splits = [
                { type: 'breakfast', pct: 0.25 },
                { type: 'snack', pct: 0.15 },
                { type: 'lunch', pct: 0.35 },
                { type: 'dinner', pct: 0.25 }
            ];
        }
        else {
            splits = [
                { type: 'breakfast', pct: 0.2 },
                { type: 'snack_1', pct: 0.1 },
                { type: 'lunch', pct: 0.3 },
                { type: 'snack_2', pct: 0.1 },
                { type: 'dinner', pct: 0.3 }
            ];
        }
        return splits.map(split => ({
            mealType: split.type,
            calories: Math.round(totalCalories * split.pct),
            protein: Math.round(macros.protein * split.pct),
            carbs: Math.round(macros.carbs * split.pct),
            fat: Math.round(macros.fat * split.pct)
        }));
    }
}
exports.CalculatorService = CalculatorService;
//# sourceMappingURL=calculator.service.js.map