export declare class CalculatorService {
    static calculateBMR(weightKg: number, heightCm: number, age: number, sex: string): number;
    static calculateTDEE(bmr: number, fitnessLevel: number): number;
    static adjustCaloriesForGoal(tdee: number, goal: string): number;
    static calculateDailyMacros(calories: number, weightKg: number, goal: string): {
        calories: number;
        protein: number;
        carbs: number;
        fat: number;
    };
    static calculateMealSplits(totalCalories: number, macros: any, mealsPerDayStr: string): {
        mealType: any;
        calories: number;
        protein: number;
        carbs: number;
        fat: number;
    }[];
}
