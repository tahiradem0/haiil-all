"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ScienceFormulas = void 0;
class ScienceFormulas {
    static calculateBMR(weight_kg, height_cm, age, sex) {
        let bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age;
        bmr += sex === 'male' ? 5 : -161;
        return bmr;
    }
    static calculateTDEE(bmr, trainingDays) {
        let activityMultiplier = 1.2;
        if (trainingDays >= 1 && trainingDays <= 3)
            activityMultiplier = 1.375;
        else if (trainingDays >= 4 && trainingDays <= 5)
            activityMultiplier = 1.55;
        else if (trainingDays >= 6)
            activityMultiplier = 1.725;
        return bmr * activityMultiplier;
    }
    static calculateMacros(tdee, weight_kg, goal) {
        let targetCalories = tdee;
        if (goal === 'muscle_gain') {
            targetCalories += 300;
        }
        else if (goal === 'fat_loss') {
            targetCalories -= 500;
        }
        const protein_g = Math.round(weight_kg * 2.2);
        const proteinCalories = protein_g * 4;
        const fatCalories = targetCalories * 0.25;
        const fat_g = Math.round(fatCalories / 9);
        const remainingCalories = targetCalories - proteinCalories - fatCalories;
        const carbs_g = Math.max(0, Math.round(remainingCalories / 4));
        return {
            calories: Math.round(targetCalories),
            protein_g,
            fat_g,
            carbs_g,
        };
    }
}
exports.ScienceFormulas = ScienceFormulas;
//# sourceMappingURL=science-formulas.js.map