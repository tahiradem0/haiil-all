// src/modules/nutrition-ai/calculator.service.ts

export class CalculatorService {
  /**
   * Calculates Basal Metabolic Rate using Mifflin-St Jeor equation.
   */
  static calculateBMR(weightKg: number, heightCm: number, age: number, sex: string): number {
    let bmr = (10 * weightKg) + (6.25 * heightCm) - (5 * age);
    if (sex.toLowerCase() === 'male') {
      bmr += 5;
    } else {
      bmr -= 161;
    }
    return bmr;
  }

  /**
   * Calculates Total Daily Energy Expenditure (TDEE).
   */
  static calculateTDEE(bmr: number, fitnessLevel: number): number {
    // fitnessLevel 1-10 mapping to activity multipliers
    // 1-2: Sedentary (1.2)
    // 3-4: Lightly active (1.375)
    // 5-6: Moderately active (1.55)
    // 7-8: Very active (1.725)
    // 9-10: Extra active (1.9)
    let multiplier = 1.2;
    if (fitnessLevel >= 3 && fitnessLevel <= 4) multiplier = 1.375;
    else if (fitnessLevel >= 5 && fitnessLevel <= 6) multiplier = 1.55;
    else if (fitnessLevel >= 7 && fitnessLevel <= 8) multiplier = 1.725;
    else if (fitnessLevel >= 9) multiplier = 1.9;

    return bmr * multiplier;
  }

  /**
   * Adjusts daily calories based on user goal.
   */
  static adjustCaloriesForGoal(tdee: number, goal: string): number {
    switch (goal?.toLowerCase()) {
      case 'fat_loss':
        return tdee - 500; // 500 kcal deficit
      case 'muscle_gain':
        return tdee + 300; // 300 kcal surplus
      case 'maintenance':
      default:
        return tdee;
    }
  }

  /**
   * Calculates daily macros (Protein, Carbs, Fats) in grams.
   */
  static calculateDailyMacros(calories: number, weightKg: number, goal: string): { calories: number, protein: number, carbs: number, fat: number } {
    let proteinMultiplier = 1.8; // Default maintenance/general
    let fatPercentage = 0.25; // 25% of calories from fat

    if (goal?.toLowerCase() === 'muscle_gain') {
      proteinMultiplier = 2.2; // High protein
    } else if (goal?.toLowerCase() === 'fat_loss') {
      proteinMultiplier = 2.4; // Preserve muscle
      fatPercentage = 0.3; // slightly higher fat for satiety, lower carbs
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

  /**
   * Distributes total macros into individual meals.
   */
  static calculateMealSplits(totalCalories: number, macros: any, mealsPerDayStr: string) {
    const mealsPerDay = parseInt(mealsPerDayStr) || 3;
    let splits: any[] = [];

    // Simple distribution:
    if (mealsPerDay === 3) {
      splits = [
        { type: 'breakfast', pct: 0.3 },
        { type: 'lunch', pct: 0.4 },
        { type: 'dinner', pct: 0.3 }
      ];
    } else if (mealsPerDay === 4) {
      splits = [
        { type: 'breakfast', pct: 0.25 },
        { type: 'snack', pct: 0.15 },
        { type: 'lunch', pct: 0.35 },
        { type: 'dinner', pct: 0.25 }
      ];
    } else { // 5 meals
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
