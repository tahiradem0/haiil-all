import { PrismaService } from '../../prisma.service';
import { CalculatorService } from './calculator.service';
import { FoodFilterService } from './food-filter.service';
import { MealGeneratorService } from './meal-generator.service';

export class NutritionAIService {
  private static cachedFoods: { data: any[]; expiresAt: number } | null = null;

  static invalidateFoodCache() {
    this.cachedFoods = null;
  }

  /**
   * Generates a 7-day meal plan for a specific user.
   */
  static async generateWeeklyPlan(prisma: PrismaService, userId: string) {
    console.log(`[Nutrition AI] Starting generation for user ${userId}`);

    const userProfile = await prisma.user_profiles.findUnique({
      where: { user_id: userId }
    });

    if (!userProfile) throw new Error('User profile not found');

    const feedbackRows = await prisma.user_feedback.findMany({
      where: { user_id: userId, item_type: 'food' },
      select: { item_id: true, reaction: true },
    }).catch(() => []);
    const likedIds = new Set<string>();
    const dislikedIds = new Set<string>();
    for (const fb of feedbackRows) {
      if (fb.reaction === 'like') likedIds.add(fb.item_id);
      else if (fb.reaction === 'dislike') dislikedIds.add(fb.item_id);
    }
    const enrichedProfile: any = {
      ...userProfile,
      _likedFoodIds: likedIds,
      _dislikedFoodIds: dislikedIds,
      food_preferences: (userProfile as any).food_preferences || {},
    };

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

    // 2. Fetch active foods in MTU-safe paginated slim chunks (cached 120s to speed consecutive regens)
    let allFoods: any[] = [];
    if (this.cachedFoods && this.cachedFoods.expiresAt > Date.now() && this.cachedFoods.data.length > 0) {
      allFoods = this.cachedFoods.data;
    } else {
      for (let offset = 0; ; offset += 25) {
        const chunkRows = await prisma.$queryRawUnsafe<any[]>(
          `SELECT f.food_id, f.name, f.name_am, f.food_culture, f.food_type, f.meal_type,
                  f.is_active, f.is_recipe, f.image_url, f.in_season_months,
                  f.price_per_portion_etb, f.budget_tier, f.vehicle_type, f.spice_level,
                  c.name as category_name,
                  (SELECT json_agg(json_build_object('allergens', json_build_object('name', a.name)))
                   FROM food_allergens fa JOIN allergens a ON fa.allergen_id = a.allergen_id
                   WHERE fa.food_id = f.food_id) as food_allergens,
                  (SELECT json_agg(json_build_object('food_tags', json_build_object('name', t.name)))
                   FROM food_tag_map ftm JOIN food_tags t ON ftm.tag_id = t.tag_id
                   WHERE ftm.food_id = f.food_id) as food_tag_map,
                  (SELECT json_agg(json_build_object('suitability_score', fms.suitability_score, 'meal_types', json_build_object('name', mt.name)))
                   FROM food_meal_suitability fms JOIN meal_types mt ON fms.meal_type_id = mt.meal_type_id
                   WHERE fms.food_id = f.food_id) as food_meal_suitability,
                  (SELECT row_to_json(fm.*) FROM food_macronutrients fm WHERE fm.food_id = f.food_id) as food_macronutrients,
                  (SELECT row_to_json(fmic.*) FROM food_micronutrients fmic WHERE fmic.food_id = f.food_id) as food_micronutrients,
                  (SELECT row_to_json(fqm.*) FROM food_quality_metrics fqm WHERE fqm.food_id = f.food_id) as food_quality_metrics,
                  (SELECT json_agg(json_build_object('portion_name', fp.portion_name, 'portion_name_am', fp.portion_name_am, 'grams_equivalent', fp.grams_equivalent, 'is_default', fp.is_default))
                   FROM food_portions fp WHERE fp.food_id = f.food_id) as food_portions,
                  (SELECT row_to_json(fmi.*) FROM food_macro_index fmi WHERE fmi.food_id = f.food_id) as food_macro_index,
                  (SELECT row_to_json(fgs.*) FROM food_goal_scores fgs WHERE fgs.food_id = f.food_id) as food_goal_scores,
                  (SELECT json_agg(fi.*) FROM food_interactions fi WHERE fi.food_id = f.food_id) as food_interactions
           FROM foods f
           LEFT JOIN food_categories c ON f.category_id = c.category_id
           WHERE f.is_active = true
           ORDER BY f.food_id
           LIMIT 25 OFFSET ${Number(offset)}`,
        );
        allFoods.push(...chunkRows);
        if (chunkRows.length < 25) break;
      }
      if (allFoods.length > 0) {
        this.cachedFoods = { data: allFoods, expiresAt: Date.now() + 120000 };
      }
    }
    let recentFoodsTracker: string[] = [];
    console.log(`[Debug] allFoods loaded from DB: ${allFoods.length}`);

    // 3. Delete existing 7-day range once, then create plans using Addis Ababa canonical dates
    const addisNow = new Date(Date.now() + 3 * 3600 * 1000);
    const rangeStartIso = addisNow.toISOString().split('T')[0];
    const rangeEndDate = new Date(addisNow);
    rangeEndDate.setUTCDate(rangeEndDate.getUTCDate() + 7);
    const rangeEndIso = rangeEndDate.toISOString().split('T')[0];
    await prisma.mealPlan.deleteMany({
      where: {
        userId,
        date: { gte: new Date(`${rangeStartIso}T00:00:00.000Z`), lt: new Date(`${rangeEndIso}T00:00:00.000Z`) },
      },
    });

    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const d = new Date(addisNow);
      d.setUTCDate(d.getUTCDate() + dayOffset);
      const isoDate = d.toISOString().split('T')[0];
      const targetDate = new Date(`${isoDate}T00:00:00.000Z`);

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
        let eligibleFoods = FoodFilterService.filterEligibleFoods(dayCandidates, enrichedProfile, split.mealType, targetDate);
        if (eligibleFoods.length === 0) {
          eligibleFoods = FoodFilterService.filterEligibleFoods(allFoods, enrichedProfile, split.mealType, targetDate);
        }
        const scoredFoods = FoodFilterService.scoreFoods(eligibleFoods, enrichedProfile, recentFoodsTracker, split.mealType);
        if (dayOffset === 0) console.log(`[Debug] ${split.mealType}: found ${eligibleFoods.length} eligible, ${scoredFoods.length} scored`);

        // Generate Meal
        const mealItems = MealGeneratorService.generateMeal(split, scoredFoods, enrichedProfile, allFoods);

        // Add to tracker for variety penalty
        mealItems.forEach(item => {
          dailyUsedFoods.push(item.foodId);
          recentFoodsTracker.push(item.foodId);
          mealPlanItemsToCreate.push({
            mealType: split.mealType,
            foodId: item.foodId,
            foodName: item.foodName,
            foodNameAm: item.foodNameAm || item.foodName,
            portionName: item.portionName,
            portionNameAm: item.portionNameAm || item.portionName,
            priceEtb: Number(item.priceEtb || 0),
            vehicleType: item.vehicleType || 'none',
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
   * Submits user feedback (like/dislike/neutral) for a specific food.
   */
  static async submitFeedback(
    prisma: PrismaService,
    userId: string,
    foodId: string,
    action: 'like' | 'dislike' | 'neutral',
  ) {
    const food = await prisma.foods.findUnique({
      where: { food_id: foodId }
    });

    if (!food) {
      throw new Error('Food not found');
    }

    let userProfile = await prisma.user_profiles.findUnique({
      where: { user_id: userId }
    });

    if (!userProfile) {
      userProfile = await prisma.user_profiles.create({
        data: { user_id: userId, goal: 'muscle_gain' },
      });
    }

    if (action === 'neutral') {
      await prisma.user_feedback.deleteMany({
        where: { user_id: userId, item_type: 'food', item_id: foodId },
      });
    } else {
      await prisma.user_feedback.upsert({
        where: {
          user_id_item_type_item_id: {
            user_id: userId,
            item_type: 'food',
            item_id: foodId,
          },
        },
        update: { reaction: action },
        create: {
          user_id: userId,
          item_type: 'food',
          item_id: foodId,
          reaction: action,
        },
      });
    }

    const foodLower = (food.name || '').toLowerCase().trim();
    let dislikedFoods = (userProfile.disliked_foods || []).filter(Boolean);

    if (action === 'dislike') {
      if (!dislikedFoods.some((d) => d.toLowerCase().trim() === foodLower)) {
        dislikedFoods.push(food.name);
      }
    } else {
      dislikedFoods = dislikedFoods.filter((d) => d.toLowerCase().trim() !== foodLower);
    }

    await prisma.user_profiles.update({
      where: { user_id: userId },
      data: { disliked_foods: dislikedFoods }
    });

    const likedRows = await prisma.user_feedback.findMany({
      where: { user_id: userId, item_type: 'food', reaction: 'like' },
      select: { item_id: true },
    });

    console.log(`[Nutrition AI] User ${userId} ${action}d ${food.name}. Preferences updated.`);
    return {
      action,
      foodId,
      foodName: food.name,
      foodNameAm: (food as any).name_am || food.name,
      dislikedFoods,
      likedFoodIds: likedRows.map((r) => r.item_id),
    };
  }
}
