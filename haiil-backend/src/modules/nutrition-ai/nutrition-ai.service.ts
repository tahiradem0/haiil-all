import { PrismaService } from '../../prisma.service';
import { CalculatorService } from './calculator.service';
import { FoodFilterService } from './food-filter.service';
import { MealGeneratorService } from './meal-generator.service';

export class NutritionAIService {
  /**
   * Generates a 7-day meal plan for a specific user.
   */
  static async generateWeeklyPlan(prisma: PrismaService, userId: string) {
    console.log(`[Nutrition AI] Starting generation for user ${userId}`);

    const userProfile = await prisma.user_profiles.findUnique({
      where: { user_id: userId }
    });

    if (!userProfile) throw new Error('User profile not found');

    // 1. Calculate Targets
    const bmr = CalculatorService.calculateBMR(
      userProfile.weight_kg || 70,
      userProfile.height_cm || 170,
      userProfile.age || 25,
      userProfile.sex || 'male'
    );
    const tdee = CalculatorService.calculateTDEE(bmr, userProfile.fitness_level || 5);
    let dailyCalories = CalculatorService.calculateDailyMacros(
      CalculatorService.adjustCaloriesForGoal(tdee, userProfile.goal || 'maintenance'),
      userProfile.weight_kg || 70,
      userProfile.goal || 'maintenance',
      (userProfile.restrictions as string[]) || []
    );

    // Apply Weekly Reflection Adjustments
    if (userProfile.weekly_feedback) {
      const fb = userProfile.weekly_feedback as any;
      if (fb.hungry === 'Yes' || fb.portion === 'Too Small') {
        dailyCalories.calories += 200;
        dailyCalories.carbs += 30;
        console.log(`[Nutrition AI] Increased calories due to weekly feedback (hungry/small portions)`);
      }
      if (fb.portion === 'Too Large') {
        dailyCalories.calories -= 150;
        dailyCalories.carbs -= 20;
        console.log(`[Nutrition AI] Decreased calories due to weekly feedback (large portions)`);
      }
    }

    // Apply override if it exists
    const mealsPerDay = userProfile.meals_today_override 
      ? String(userProfile.meals_today_override) 
      : (userProfile.meals_per_day || '3');

    const mealSplits = CalculatorService.calculateMealSplits(
      CalculatorService.adjustCaloriesForGoal(tdee, userProfile.goal || 'maintenance'),
      dailyCalories,
      mealsPerDay
    );

    // 2. Fetch all foods from DB
    // We use raw query to get the complex relations matching the logic from the admin panel
    const foodsResult = await prisma.$queryRaw`
      SELECT f.*, 
             (SELECT json_agg(fa.*) FROM food_allergens fa JOIN allergens a ON fa.allergen_id = a.allergen_id WHERE fa.food_id = f.food_id) as food_allergens,
             (SELECT json_agg(ftm.*) FROM food_tag_map ftm JOIN food_tags t ON ftm.tag_id = t.tag_id WHERE ftm.food_id = f.food_id) as food_tag_map,
             (SELECT row_to_json(fm.*) FROM food_macronutrients fm WHERE fm.food_id = f.food_id) as food_macronutrients,
             (SELECT json_agg(fp.*) FROM food_portions fp WHERE fp.food_id = f.food_id) as food_portions,
             (SELECT row_to_json(fmi.*) FROM food_macro_index fmi WHERE fmi.food_id = f.food_id) as food_macro_index,
             (SELECT row_to_json(fgs.*) FROM food_goal_scores fgs WHERE fgs.food_id = f.food_id) as food_goal_scores,
             (SELECT json_agg(fi.*) FROM food_interactions fi WHERE fi.food_id = f.food_id) as food_interactions
      FROM foods f
      WHERE f.is_active = true
    `;

    const allFoods: any[] = foodsResult as any[];
    let recentFoodsTracker: string[] = [];
    console.log(`[Debug] allFoods loaded from DB: ${allFoods.length}`);

    // 3. Generate 7 days
    const today = new Date();
    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const targetDate = new Date(today);
      targetDate.setDate(today.getDate() + dayOffset);
      
      // Delete existing plan for this date if it exists
      await prisma.mealPlan.deleteMany({
        where: { userId, date: targetDate }
      });

      let dailyTotalCals = 0;
      let dailyTotalPro = 0;
      let dailyTotalCarbs = 0;
      let dailyTotalFat = 0;
      const mealPlanItemsToCreate: any[] = [];
      const dailyUsedFoods: string[] = [];

      for (const split of mealSplits) {
        // Filter out foods already used today to guarantee variety (except staple Injera)
        const dayCandidates = allFoods.filter(f => 
          !dailyUsedFoods.includes(f.food_id) || (f.name || '').toLowerCase().includes('injera')
        );

        // Filter and Score
        const eligibleFoods = FoodFilterService.filterEligibleFoods(dayCandidates, userProfile, split.mealType);
        const scoredFoods = FoodFilterService.scoreFoods(eligibleFoods, userProfile, recentFoodsTracker, split.mealType);
        if (dayOffset === 0) console.log(`[Debug] ${split.mealType}: found ${eligibleFoods.length} eligible, ${scoredFoods.length} scored`);

        // Generate Meal
        const mealItems = MealGeneratorService.generateMeal(split, scoredFoods, userProfile, allFoods);

        // Add to tracker for variety penalty
        mealItems.forEach(item => {
          dailyUsedFoods.push(item.foodId);
          recentFoodsTracker.push(item.foodId);
          mealPlanItemsToCreate.push({
            mealType: split.mealType,
            foodId: item.foodId,
            foodName: item.foodName,
            portionName: item.portionName,
            quantity: item.quantity,
            calories: item.calories,
            protein: item.protein,
            carbs: item.carbs,
            fat: item.fat,
            imageUrl: item.imageUrl
          });

          dailyTotalCals += item.calories;
          dailyTotalPro += item.protein;
          dailyTotalCarbs += item.carbs;
          dailyTotalFat += item.fat;
        });
      }

      // Keep tracker from getting too large, only track last ~15 foods
      if (recentFoodsTracker.length > 20) {
        recentFoodsTracker = recentFoodsTracker.slice(recentFoodsTracker.length - 20);
      }

      // Save to database
      await prisma.mealPlan.create({
        data: {
          userId,
          date: targetDate,
          totalCalories: dailyTotalCals,
          totalProtein: dailyTotalPro,
          totalCarbs: dailyTotalCarbs,
          totalFat: dailyTotalFat,
          items: {
            create: mealPlanItemsToCreate
          }
        }
      });
      
      console.log(`[Nutrition AI] Generated day ${dayOffset + 1}/7 for user ${userId}`);
    }
  }

  /**
   * Submits user feedback (like/dislike) for a specific food.
   */
  static async submitFeedback(prisma: PrismaService, userId: string, foodId: string, action: 'like' | 'dislike') {
    
    const food = await prisma.foods.findUnique({
      where: { food_id: foodId }
    });

    if (!food) {
      throw new Error('Food not found');
    }

    const userProfile = await prisma.user_profiles.findUnique({
      where: { user_id: userId }
    });

    if (!userProfile) {
      throw new Error('User profile not found');
    }

    let dislikedFoods = userProfile.disliked_foods || [];
    
    if (action === 'dislike') {
      if (!dislikedFoods.includes(food.name)) {
        dislikedFoods.push(food.name);
      }
    } else if (action === 'like') {
      dislikedFoods = dislikedFoods.filter(f => f !== food.name);
    }

    await prisma.user_profiles.update({
      where: { user_id: userId },
      data: { disliked_foods: dislikedFoods }
    });
    
    console.log(`[Nutrition AI] User ${userId} ${action}d ${food.name}. Preferences updated.`);
  }
}
