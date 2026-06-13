export class ScienceFormulas {
  /**
   * Calculates Basal Metabolic Rate using the Mifflin-St. Jeor Equation
   * @param weight_kg User weight in kg
   * @param height_cm User height in cm
   * @param age User age in years
   * @param sex 'male' or 'female'
   * @returns BMR in kcal
   */
  static calculateBMR(weight_kg: number, height_cm: number, age: number, sex: string): number {
    let bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age;
    bmr += sex === 'male' ? 5 : -161;
    return bmr;
  }

  /**
   * Calculates Total Daily Energy Expenditure
   * @param bmr Basal Metabolic Rate
   * @param trainingDays Number of days the user trains per week
   * @returns TDEE in kcal
   */
  static calculateTDEE(bmr: number, trainingDays: number): number {
    let activityMultiplier = 1.2; // Sedentary
    if (trainingDays >= 1 && trainingDays <= 3) activityMultiplier = 1.375; // Lightly active
    else if (trainingDays >= 4 && trainingDays <= 5) activityMultiplier = 1.55; // Moderately active
    else if (trainingDays >= 6) activityMultiplier = 1.725; // Very active

    return bmr * activityMultiplier;
  }

  /**
   * Calculates specific macro targets based on TDEE and Goal
   * @param tdee Total Daily Energy Expenditure
   * @param weight_kg User weight in kg
   * @param goal 'muscle_gain', 'fat_loss', or 'maintenance'
   * @returns Object with target calories and macros (grams)
   */
  static calculateMacros(tdee: number, weight_kg: number, goal: string) {
    let targetCalories = tdee;

    if (goal === 'muscle_gain') {
      targetCalories += 300;
    } else if (goal === 'fat_loss') {
      targetCalories -= 500;
    }

    // Protein anchored to lean body mass (using total weight as proxy for now: 2.2g/kg)
    const protein_g = Math.round(weight_kg * 2.2);
    const proteinCalories = protein_g * 4;

    // Fat minimum of 25% of total calories for hormonal health
    const fatCalories = targetCalories * 0.25;
    const fat_g = Math.round(fatCalories / 9);

    // Remaining calories go to carbs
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
