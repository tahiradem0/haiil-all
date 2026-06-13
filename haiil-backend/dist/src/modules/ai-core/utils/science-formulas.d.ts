export declare class ScienceFormulas {
    static calculateBMR(weight_kg: number, height_cm: number, age: number, sex: string): number;
    static calculateTDEE(bmr: number, trainingDays: number): number;
    static calculateMacros(tdee: number, weight_kg: number, goal: string): {
        calories: number;
        protein_g: number;
        fat_g: number;
        carbs_g: number;
    };
}
