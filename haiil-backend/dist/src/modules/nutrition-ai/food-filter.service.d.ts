export declare class FoodFilterService {
    static filterEligibleFoods(allFoods: any[], userProfile: any, mealType: string): any[];
    static scoreFoods(eligibleFoods: any[], userProfile: any, recentFoods?: string[]): any[];
}
