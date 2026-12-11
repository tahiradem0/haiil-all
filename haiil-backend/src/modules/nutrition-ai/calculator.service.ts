// src/modules/nutrition-ai/calculator.service.ts

export class CalculatorService {
  /**
   * Calculates Basal Metabolic Rate using Mifflin-St Jeor equation.
   */
  static calculateBMR(weightKg: number, heightCm: number, age: number, sex: string): number {
    let bmr = (10 * weightKg) + (6.25 * heightCm) - (5 * age);
    if (sex?.toLowerCase() === 'male') {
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
    let multiplier = 1.2;
    if (fitnessLevel >= 3 && fitnessLevel <= 4) multiplier = 1.375;
    else if (fitnessLevel >= 5 && fitnessLevel <= 6) multiplier = 1.55;
    else if (fitnessLevel >= 7 && fitnessLevel <= 8) multiplier = 1.725;
    else if (fitnessLevel >= 9) multiplier = 1.9;

    return bmr * multiplier;
  }

  /**
   * Adjusts daily calories based on user goal with a safe physiological floor.
   */
  static adjustCaloriesForGoal(tdee: number, goal: string): number {
    switch (goal?.toLowerCase()) {
      case 'fat_loss':
        return Math.max(1200, tdee - 500); // Enforce safe baseline floor of 1200 kcal
      case 'muscle_gain':
        return tdee + 300; // Lean bulk
      case 'maintenance':
      default:
        return tdee;
    }
  }

  /**
   * Calculates daily macros with dynamic clamping for fasting/vegan and body types.
   */
  static calculateDailyMacros(
    calories: number,
    weightKg: number,
    goal: string,
    restrictions: string[] = []
  ): { calories: number; protein: number; carbs: number; fat: number } {
    const isFastingOrVegan = restrictions.some(r =>
      ['fasting', 'vegan', 'plant_based'].includes(r.toLowerCase())
    );

    let proteinMultiplier = 1.8; // Default maintenance
    let fatPercentage = 0.25;

    if (goal?.toLowerCase() === 'muscle_gain') {
      proteinMultiplier = isFastingOrVegan ? 1.8 : 2.2;
      fatPercentage = 0.25;
    } else if (goal?.toLowerCase() === 'fat_loss') {
      // Plant proteins carry carbohydrates; dynamic clamp prevents impossible calorie deficits
      proteinMultiplier = isFastingOrVegan ? 1.5 : 2.2;
      fatPercentage = isFastingOrVegan ? 0.22 : 0.30;
    }

    let proteinGrams = weightKg * proteinMultiplier;

    // Safety Clamp: Protein calories should never exceed 35% of total caloric intake
    if ((proteinGrams * 4) > (calories * 0.35)) {
      proteinGrams = (calories * 0.30) / 4;
    }

    const proteinCalories = proteinGrams * 4;
    const fatCalories = calories * fatPercentage;
    const fatGrams = fatCalories / 9;

    const remainingCalories = calories - proteinCalories - fatCalories;
    const carbGrams = Math.max(0, remainingCalories / 4);

    return {
      calories: Math.round(calories),
      protein: Math.round(proteinGrams),
      carbs: Math.round(carbGrams),
      fat: Math.round(fatGrams)
    };
  }

  /**
   * Historic food_goal_scores rows were written on two different scales:
   * some are 0-1 fractions, others are 0-100 percentages. Normalise every
   * value to 0-100 before it is used as a scoring bonus.
   */
  static normalizeGoalScore(score: number | string | null | undefined): number {
    if (score === null || score === undefined || score === '') return 50;
    const numeric = Number(score);
    if (!Number.isFinite(numeric)) return 50;
    const normalized = numeric > 0 && numeric <= 1 ? numeric * 100 : numeric;
    return Math.max(0, Math.min(100, normalized));
  }

  /**
   * Distributes total macros into individual meals ensuring main meals hit MPS.
   * Supports 2-6 meals explicitly. Out-of-range values are clamped rather than
   * silently falling into the old 5-meal branch.
   */
  static calculateMealSplits(totalCalories: number, macros: any, mealsPerDayStr: string) {
    const parsed = parseInt(mealsPerDayStr, 10);
    const mealsPerDay = Math.min(6, Math.max(2, Number.isFinite(parsed) ? parsed : 3));
    let splits: { type: string; pct: number }[] = [];

    switch (mealsPerDay) {
      case 2:
        splits = [
          { type: 'breakfast', pct: 0.40 },
          { type: 'dinner', pct: 0.60 },
        ];
        break;
      case 3:
        splits = [
          { type: 'breakfast', pct: 0.30 },
          { type: 'lunch', pct: 0.40 },
          { type: 'dinner', pct: 0.30 },
        ];
        break;
      case 4:
        splits = [
          { type: 'breakfast', pct: 0.25 },
          { type: 'snack', pct: 0.15 },
          { type: 'lunch', pct: 0.35 },
          { type: 'dinner', pct: 0.25 },
        ];
        break;
      case 5:
        splits = [
          { type: 'breakfast', pct: 0.20 },
          { type: 'snack_1', pct: 0.10 },
          { type: 'lunch', pct: 0.30 },
          { type: 'snack_2', pct: 0.10 },
          { type: 'dinner', pct: 0.30 },
        ];
        break;
      case 6:
        splits = [
          { type: 'breakfast', pct: 0.20 },
          { type: 'snack_1', pct: 0.10 },
          { type: 'lunch', pct: 0.25 },
          { type: 'snack_2', pct: 0.10 },
          { type: 'dinner', pct: 0.25 },
          { type: 'supper', pct: 0.10 },
        ];
        break;
      default: {
        // Defensive branch; unreachable with the clamp above but keeps the
        // function total-safe if the clamp is ever changed.
        const pct = 1 / mealsPerDay;
        splits = Array.from({ length: mealsPerDay }, (_, i) => ({
          type: i === 0 ? 'breakfast' : i === mealsPerDay - 1 ? 'dinner' : `meal_${i + 1}`,
          pct,
        }));
      }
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
