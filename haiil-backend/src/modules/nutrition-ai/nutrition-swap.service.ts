import { Injectable, BadRequestException, ForbiddenException, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma.service';
import { FoodFilterService } from './food-filter.service';
import { NutritionCatalogService } from './nutrition-catalog.service';
import { DeepSeekNutritionService } from './deepseek-nutrition.service';

@Injectable()
export class NutritionSwapService {
  private readonly logger = new Logger(NutritionSwapService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly deepseek: DeepSeekNutritionService,
  ) {}

  private getAddisDateStr(offsetDays = 0): string {
    const addisMs = Date.now() + 3 * 3600 * 1000;
    const d = new Date(addisMs);
    if (offsetDays !== 0) d.setUTCDate(d.getUTCDate() + offsetDays);
    return d.toISOString().split('T')[0];
  }

  private async resolveUserId(userId?: string, contact?: string): Promise<string | null> {
    if (userId) return userId;
    const clean = String(contact || '').trim();
    if (!clean) return null;
    const altPhone = clean.startsWith('+251')
      ? '0' + clean.slice(4)
      : clean.startsWith('0')
        ? '+251' + clean.slice(1)
        : clean;
    const rows = await this.prisma.$queryRawUnsafe<any[]>(
      `SELECT user_id FROM app_users WHERE LOWER(email) = LOWER($1) OR phone = $1 OR phone = $2 LIMIT 1`,
      clean,
      altPhone,
    );
    return rows?.[0]?.user_id || null;
  }

  getSicknessOptions() {
    return [
      { id: 'Fever', name: 'Fever', amharic: 'ትኩሳት' },
      { id: 'Cold', name: 'Cold / Flu', amharic: 'ጉንፋን' },
      { id: 'Stomach ache', name: 'Stomach ache', amharic: 'የሆድ ህመም' },
      { id: 'Headache', name: 'Headache', amharic: 'ራስ ምታት' },
      { id: 'Nausea', name: 'Nausea', amharic: 'ማቅለሽለሽ' },
      { id: 'Fatigue', name: 'Fatigue / Low Energy', amharic: 'ድካም' },
      { id: 'Loss of Appetite', name: 'Loss of Appetite', amharic: 'የምግብ ፍላጎት ማጣት' },
      { id: 'Muscle Soreness', name: 'Muscle Soreness', amharic: 'የጡንቻ ህመም' },
    ];
  }

  private static emojiFor(name: string): string {
    const lower = String(name || '').toLowerCase();
    if (lower.includes('kinche') || lower.includes('porridge') || lower.includes('genfo') || lower.includes('bula')) return '🥣';
    if (lower.includes('egg') || lower.includes('enkulal')) return '🍳';
    if (lower.includes('chechebsa') || lower.includes('pancake')) return '🥞';
    if (lower.includes('injera') || lower.includes('fitfit') || lower.includes('firfir')) return '🫓';
    if (lower.includes('salata') || lower.includes('salad') || lower.includes('azifa')) return '🥗';
    if (lower.includes('gomen') || lower.includes('cabbage')) return '🥬';
    if (lower.includes('tibs') || lower.includes('meat') || lower.includes('siga') || lower.includes('minchet')) return '🥩';
    if (lower.includes('doro') || lower.includes('chicken')) return '🍗';
    if (lower.includes('fish') || lower.includes('asa') || lower.includes('tilapia') || lower.includes('perch')) return '🐟';
    if (lower.includes('smoothie') || lower.includes('mango') || lower.includes('avocado')) return '🥤';
    if (lower.includes('kolo') || lower.includes('lupin') || lower.includes('soy')) return '🥜';
    return '🍲';
  }

  /**
   * Cold-start personalisation: a swap-out is a soft dislike, a swap-in is a
   * soft like. Stored in user_profiles.food_preferences so the main scorer can
   * use these signals on the next generation.
   */
  private async recordSwapPreference(
    userId: string,
    swappedOutId: string | undefined,
    swappedOutName: string | undefined,
    swappedInId: string | undefined,
  ): Promise<void> {
    const preferences = await NutritionCatalogService.loadProfileMeta(this.prisma, userId)
      .then((meta) => meta.food_preferences || {})
      .catch(() => ({}));
    const readIds = (value: any): string[] =>
      Array.isArray(value) ? value.map(String).filter(Boolean) : [];
    const avoid = readIds(preferences.avoidFoodIds);
    const preferred = readIds(preferences.preferredFoodIds);

    if (swappedOutId && !avoid.includes(String(swappedOutId))) avoid.push(String(swappedOutId));
    if (swappedInId && !preferred.includes(String(swappedInId))) preferred.push(String(swappedInId));
    if (!swappedOutId && !swappedInId) return;

    const next = {
      ...preferences,
      avoidFoodIds: avoid.slice(-12),
      preferredFoodIds: preferred.slice(-12),
      lastSwappedOutName: typeof swappedOutName === 'string' ? swappedOutName.slice(0, 120) : undefined,
    };
    await this.prisma.$executeRawUnsafe(
      `UPDATE user_profiles
          SET food_preferences = COALESCE(food_preferences, '{}'::jsonb) || $2::jsonb
        WHERE user_id = $1::uuid`,
      userId,
      JSON.stringify(next),
    ).catch((error: any) => {
      this.logger.error(`Could not persist swap preference for ${userId}: ${error?.message || error}`);
    });
  }

  async handleEatenUpdate(body: any, authUser?: any) {
    const {
      itemId,
      foodId,
      mealPlanId,
      eaten = true,
      contact,
      userId,
      date,
      foodName,
      mealType,
      calories,
      protein,
      carbs,
      fat,
    } = body || {};

    let targetUserId = await this.resolveUserId(userId, contact);
    if (!targetUserId && authUser?.role === 'member' && authUser?.id) {
      targetUserId = authUser.id;
    }
    if (authUser?.role === 'member' && targetUserId && authUser.id && targetUserId !== authUser.id) {
      throw new ForbiddenException('You can only update your own meal plan.');
    }
    const isEatenVal = Boolean(eaten);
    const targetDate = date ? String(date).split('T')[0] : this.getAddisDateStr(0);

    if (mealPlanId && authUser?.role === 'member' && targetUserId) {
      const planRows = await this.prisma.$queryRawUnsafe<any[]>(
        `SELECT id FROM "MealPlan" WHERE id = $1 AND "userId" = $2::uuid LIMIT 1`,
        String(mealPlanId),
        targetUserId,
      ).catch(() => []);
      if (!planRows || planRows.length === 0) {
        throw new ForbiddenException('You can only update your own meal plan.');
      }
    }

    // Count the rows we really changed, so the app can retry when nothing matched.
    let matched = 0;
    const runUpdate = async (sql: string, ...params: any[]) => {
      const changed = await this.prisma
        .$executeRawUnsafe(sql, ...params)
        .catch((error: any) => {
          this.logger.error(`Nutrition DB write failed: ${error?.message || error}`);
          return 0;
        });
      matched += Number(changed) || 0;
    };

    if (targetUserId) {
      if (itemId) {
        await runUpdate(
          `UPDATE "MealPlanItem" SET "isEaten" = $1
           WHERE (id::text = $2 OR "foodId"::text = $2)
             AND "mealPlanId" IN (SELECT id FROM "MealPlan" WHERE "userId" = $3::uuid AND date = $4::date)`,
          isEatenVal,
          String(itemId),
          targetUserId,
          targetDate,
        );
      }
      if (foodId) {
        await runUpdate(
          `UPDATE "MealPlanItem" SET "isEaten" = $1
           WHERE "foodId"::text = $2
             AND "mealPlanId" IN (SELECT id FROM "MealPlan" WHERE "userId" = $3::uuid AND date = $4::date)`,
          isEatenVal,
          String(foodId),
          targetUserId,
          targetDate,
        );
      }
    } else if (itemId && mealPlanId) {
      await runUpdate(
        `UPDATE "MealPlanItem" SET "isEaten" = $1 WHERE "mealPlanId" = $2 AND (id::text = $3 OR "foodId"::text = $3)`,
        isEatenVal,
        String(mealPlanId),
        String(itemId),
      );
    }
    if (foodName && (mealPlanId || targetUserId)) {
      const cleanName = String(foodName).split('(')[0].split('-')[0].trim().toLowerCase();
      if (mealPlanId) {
        await runUpdate(
          `UPDATE "MealPlanItem" SET "isEaten" = $1 WHERE "mealPlanId" = $2 AND LOWER("foodName") LIKE $3`,
          isEatenVal,
          mealPlanId,
          `%${cleanName}%`,
        );
      } else if (targetUserId) {
        await runUpdate(
          `UPDATE "MealPlanItem" SET "isEaten" = $1
           WHERE "mealPlanId" IN (SELECT id FROM "MealPlan" WHERE "userId" = $2::uuid AND date = $4::date)
             AND LOWER("foodName") LIKE $3`,
          isEatenVal,
          targetUserId,
          `%${cleanName}%`,
          targetDate,
        );
      }
    }

    if (isEatenVal && targetUserId) {
      await this.prisma.$executeRawUnsafe(
        `INSERT INTO daily_nutrition_logs (log_id, user_id, food_name, meal_type, calories, protein_g, carbs_g, fat_g, logged_at)
         SELECT gen_random_uuid(), $1::uuid, $2::text, $3::text, $4, $5, $6, $7, NOW()
         WHERE NOT EXISTS (
           SELECT 1 FROM daily_nutrition_logs
           WHERE user_id = $1::uuid
             AND LOWER(food_name) = LOWER($2::text)
             AND (logged_at AT TIME ZONE 'Africa/Addis_Ababa')::date = $8::date
         )`,
        targetUserId,
        foodName || 'Meal Item',
        mealType || 'meal',
        calories ? Number(calories) : 0,
        protein ? Number(protein) : 0,
        carbs ? Number(carbs) : 0,
        fat ? Number(fat) : 0,
        targetDate,
      ).catch((error: any) => this.logger.error(`Nutrition DB write failed: ${error?.message || error}`));
    } else if (!isEatenVal && targetUserId && foodName) {
      const cleanName = String(foodName).split('(')[0].split('-')[0].trim().toLowerCase();
      await this.prisma.$executeRawUnsafe(
        `DELETE FROM daily_nutrition_logs
         WHERE user_id = $1::uuid AND LOWER(food_name) LIKE $2
           AND (logged_at AT TIME ZONE 'Africa/Addis_Ababa')::date = $3::date`,
        targetUserId,
        `%${cleanName}%`,
        targetDate,
      ).catch((error: any) => this.logger.error(`Nutrition DB write failed: ${error?.message || error}`));
    }

    return { success: matched > 0, matched, itemId, foodId, eaten: isEatenVal };
  }

  async swapMeal(body: any, authUser?: any) {
    const { userId, contact, date, mealPeriod, oldFoodId, oldFoodName, newFood } = body || {};
    if (!newFood) throw new BadRequestException('newFood payload is required');

    let targetUserId = await this.resolveUserId(userId, contact);
    if (!targetUserId && authUser?.role === 'member' && authUser?.id) {
      targetUserId = authUser.id;
    }
    if (authUser?.role === 'member' && targetUserId && authUser.id && targetUserId !== authUser.id) {
      throw new ForbiddenException('You can only modify your own meal plan.');
    }
    if (!targetUserId) throw new BadRequestException('User ID or Contact required');

    const targetDateStr = date
      ? typeof date === 'string'
        ? date.split('T')[0]
        : new Date(date).toISOString().split('T')[0]
      : this.getAddisDateStr(0);

    const planRows = await this.prisma.$queryRawUnsafe<any[]>(
      `SELECT id FROM "MealPlan" WHERE "userId"::text = $1::text AND date = $2::date LIMIT 1`,
      targetUserId,
      targetDateStr,
    );

    const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    let newFoodId = newFood.foodId || newFood.food_id || newFood.id;
    let foodMeta: any = null;
    if (!newFoodId || !UUID_REGEX.test(newFoodId)) {
      const cleanName = String(newFood.name || '').replace(/\(.*\)/, '').trim().toLowerCase();
      const foodSearch = await this.prisma.$queryRawUnsafe<any[]>(
        `SELECT f.food_id, f.name_am, f.price_per_portion_etb, f.image_url, fp.portion_name_am
         FROM foods f
         LEFT JOIN LATERAL (SELECT portion_name_am FROM food_portions WHERE food_id = f.food_id ORDER BY is_default DESC LIMIT 1) fp ON true
         WHERE LOWER(f.name) LIKE $1 LIMIT 1`,
        `%${cleanName}%`,
      ).catch(() => []);
      if (foodSearch?.[0]) foodMeta = foodSearch[0];
      newFoodId =
        foodSearch?.[0]?.food_id && UUID_REGEX.test(foodSearch[0].food_id)
          ? foodSearch[0].food_id
          : crypto.randomUUID();
    } else {
      const foodSearch = await this.prisma.$queryRawUnsafe<any[]>(
        `SELECT f.food_id, f.name_am, f.price_per_portion_etb, f.image_url, fp.portion_name_am
         FROM foods f
         LEFT JOIN LATERAL (SELECT portion_name_am FROM food_portions WHERE food_id = f.food_id ORDER BY is_default DESC LIMIT 1) fp ON true
         WHERE f.food_id = $1::uuid LIMIT 1`,
        newFoodId,
      ).catch(() => []);
      if (foodSearch?.[0]) foodMeta = foodSearch[0];
    }

    const resolvedNameAm = newFood.nameAm || newFood.foodNameAm || foodMeta?.name_am || newFood.name;
    const resolvedPortionAm = newFood.portionNameAm || newFood.servingSizeAm || foodMeta?.portion_name_am || newFood.servingSize || newFood.portionName || '1 ሳህን';
    const resolvedPriceEtb = Number(newFood.price || newFood.priceEtb || foodMeta?.price_per_portion_etb || 0);
    const resolvedImageUrl = newFood.imageUrl || newFood.image_url || foodMeta?.image_url || null;

    const cleanPeriod = String(mealPeriod || 'breakfast').toLowerCase();

    if (!planRows || planRows.length === 0) {
      const planId = crypto.randomUUID();
      const newItemId = crypto.randomUUID();
      await this.prisma.$executeRawUnsafe(
        `INSERT INTO "MealPlan" (id, "userId", date, "totalCalories", "totalProtein", "totalCarbs", "totalFat", "createdAt", "updatedAt")
         VALUES ($1, $2::uuid, $3::date, $4, $5, $6, $7, NOW(), NOW())`,
        planId,
        targetUserId,
        targetDateStr,
        Math.round(newFood.calories || 500),
        Math.round((newFood.protein || 20) * 10) / 10,
        Math.round((newFood.carbs || 60) * 10) / 10,
        Math.round((newFood.fat || 15) * 10) / 10,
      );
      await this.prisma.$executeRawUnsafe(
        `INSERT INTO "MealPlanItem" (id, "mealPlanId", "mealType", "foodId", "foodName", "foodNameAm", "portionName", "portionNameAm", "priceEtb", quantity, calories, protein, carbs, fat, "vehicleType", "imageUrl", "isEaten")
         VALUES ($1, $2, $3, $4::uuid, $5, $6, $7, $8, $9, 1, $10, $11, $12, $13, $14, $15, false)`,
        newItemId,
        planId,
        cleanPeriod,
        newFoodId,
        newFood.name,
        resolvedNameAm,
        newFood.servingSize || newFood.portionName || '1 plate',
        resolvedPortionAm,
        resolvedPriceEtb,
        Math.round(newFood.calories || 0),
        Math.round((newFood.protein || 0) * 10) / 10,
        Math.round((newFood.carbs || 0) * 10) / 10,
        Math.round((newFood.fat || 0) * 10) / 10,
        newFood.vehicleType || 'none',
        resolvedImageUrl,
      );
      await this.recordSwapPreference(targetUserId, oldFoodId, oldFoodName, String(newFoodId));
      return {
        success: true,
        message: 'Meal plan initialized and dish swapped successfully!',
        planId,
        updatedItemId: newItemId,
        dailyTotals: {
          calories: Math.round(newFood.calories || 0),
          protein: Math.round((newFood.protein || 0) * 10) / 10,
          carbs: Math.round((newFood.carbs || 0) * 10) / 10,
          fat: Math.round((newFood.fat || 0) * 10) / 10,
        },
      };
    }

    const planId = planRows[0].id;
    let itemRows: any[] = [];
    if (oldFoodId) {
      itemRows = await this.prisma.$queryRawUnsafe<any[]>(
        `SELECT id FROM "MealPlanItem" WHERE "mealPlanId" = $1 AND LOWER("mealType") = $2 AND (id = $3 OR "foodId"::text = $3) LIMIT 1`,
        planId,
        cleanPeriod,
        String(oldFoodId),
      );
    } else if (oldFoodName) {
      itemRows = await this.prisma.$queryRawUnsafe<any[]>(
        `SELECT id FROM "MealPlanItem" WHERE "mealPlanId" = $1 AND LOWER("mealType") = $2 AND LOWER("foodName") LIKE $3 LIMIT 1`,
        planId,
        cleanPeriod,
        `%${String(oldFoodName).toLowerCase().trim()}%`,
      );
    }
    if (itemRows.length === 0) {
      itemRows = await this.prisma.$queryRawUnsafe<any[]>(
        `SELECT id FROM "MealPlanItem" WHERE "mealPlanId" = $1 AND LOWER("mealType") = $2 LIMIT 1`,
        planId,
        cleanPeriod,
      );
    }

    const targetItemId = itemRows?.[0]?.id || crypto.randomUUID();
    if (!itemRows || itemRows.length === 0) {
      await this.prisma.$executeRawUnsafe(
        `INSERT INTO "MealPlanItem" (id, "mealPlanId", "mealType", "foodId", "foodName", "foodNameAm", "portionName", "portionNameAm", "priceEtb", quantity, calories, protein, carbs, fat, "vehicleType", "imageUrl", "isEaten")
         VALUES ($1, $2, $3, $4::uuid, $5, $6, $7, $8, $9, 1, $10, $11, $12, $13, $14, $15, false)`,
        targetItemId,
        planId,
        cleanPeriod,
        newFoodId,
        newFood.name,
        resolvedNameAm,
        newFood.servingSize || newFood.portionName || '1 plate (350g)',
        resolvedPortionAm,
        resolvedPriceEtb,
        Math.round(newFood.calories || 0),
        Math.round((newFood.protein || 0) * 10) / 10,
        Math.round((newFood.carbs || 0) * 10) / 10,
        Math.round((newFood.fat || 0) * 10) / 10,
        newFood.vehicleType || 'none',
        resolvedImageUrl,
      );
    } else {
      await this.prisma.$executeRawUnsafe(
        `UPDATE "MealPlanItem"
         SET "foodId" = $1::uuid,
             "foodName" = $2,
             "foodNameAm" = $10,
             calories = $3,
             protein = $4,
             carbs = $5,
             fat = $6,
             "portionName" = $7,
             "portionNameAm" = $11,
             "priceEtb" = $12,
             "vehicleType" = $8,
             "imageUrl" = $13,
             "isEaten" = false
         WHERE id = $9`,
        newFoodId,
        newFood.name,
        Math.round(newFood.calories || 0),
        Math.round((newFood.protein || 0) * 10) / 10,
        Math.round((newFood.carbs || 0) * 10) / 10,
        Math.round((newFood.fat || 0) * 10) / 10,
        newFood.servingSize || newFood.portionName || '1 plate (350g)',
        newFood.vehicleType || 'none',
        targetItemId,
        resolvedNameAm,
        resolvedPortionAm,
        resolvedPriceEtb,
        resolvedImageUrl,
      );
    }

    const totalsRows = await this.prisma.$queryRawUnsafe<any[]>(
      `SELECT COALESCE(SUM(calories), 0) as total_cals,
              COALESCE(SUM(protein), 0) as total_p,
              COALESCE(SUM(carbs), 0) as total_c,
              COALESCE(SUM(fat), 0) as total_f
       FROM "MealPlanItem" WHERE "mealPlanId" = $1`,
      planId,
    );
    const totals = totalsRows?.[0] || { total_cals: 0, total_p: 0, total_c: 0, total_f: 0 };
    await this.prisma.$executeRawUnsafe(
      `UPDATE "MealPlan"
       SET "totalCalories" = $1, "totalProtein" = $2, "totalCarbs" = $3, "totalFat" = $4, "updatedAt" = NOW()
       WHERE id = $5`,
      Math.round(parseFloat(totals.total_cals)),
      Math.round(parseFloat(totals.total_p) * 10) / 10,
      Math.round(parseFloat(totals.total_c) * 10) / 10,
      Math.round(parseFloat(totals.total_f) * 10) / 10,
      planId,
    );

    await this.recordSwapPreference(targetUserId, oldFoodId, oldFoodName, String(newFoodId));

    return {
      success: true,
      message: 'Meal swapped and persisted successfully in PostgreSQL!',
      planId,
      updatedItemId: targetItemId,
      dailyTotals: {
        calories: Math.round(parseFloat(totals.total_cals)),
        protein: Math.round(parseFloat(totals.total_p) * 10) / 10,
        carbs: Math.round(parseFloat(totals.total_c) * 10) / 10,
        fat: Math.round(parseFloat(totals.total_f) * 10) / 10,
      },
    };
  }

  async getSwapAlternatives(query: any, authUser?: any) {
    const { mealPeriod, foodId, contact, userId, date } = query || {};
    let targetUserId = await this.resolveUserId(userId, contact);
    if (!targetUserId && authUser?.role === 'member' && authUser?.id) {
      targetUserId = authUser.id;
    }
    if (authUser?.role === 'member' && targetUserId && authUser.id && targetUserId !== authUser.id) {
      throw new ForbiddenException('You can only access your own meal alternatives.');
    }

    const [profile, meta, feedbackRows] = await Promise.all([
      targetUserId
        ? this.prisma.user_profiles.findUnique({ where: { user_id: targetUserId } }).catch((error: any) => {
            this.logger.error(`Swap profile lookup failed: ${error?.message || error}`);
            return null;
          })
        : Promise.resolve(null),
      targetUserId ? NutritionCatalogService.loadProfileMeta(this.prisma, targetUserId) : Promise.resolve({}),
      targetUserId
        ? this.prisma.user_feedback.findMany({
            where: { user_id: targetUserId, item_type: 'food' },
            select: { item_id: true, reaction: true },
          }).catch((error: any) => {
            this.logger.error(`Swap feedback lookup failed: ${error?.message || error}`);
            return [];
          })
        : Promise.resolve([]),
    ]);

    const likedIds = new Set<string>();
    const dislikedIds = new Set<string>();
    for (const feedback of feedbackRows || []) {
      if (feedback.reaction === 'like') likedIds.add(String(feedback.item_id));
      else if (feedback.reaction === 'dislike') dislikedIds.add(String(feedback.item_id));
    }

    const profileForRules: any = {
      ...(profile || {}),
      ...(meta || {}),
      _likedFoodIds: likedIds,
      _dislikedFoodIds: dislikedIds,
      food_preferences: (meta as any)?.food_preferences || {},
    };

    const cleanPeriod = String(mealPeriod || 'lunch').toLowerCase();
    const planDate = date ? new Date(date) : new Date();
    const isHalal = (profileForRules.restrictions || []).some((r: string) =>
      String(r).toLowerCase().includes('halal'),
    );
    const rLower = (profileForRules.restrictions || []).map((r: string) => String(r).toLowerCase());
    const dow = planDate.getDay();
    const isFastingDay =
      (rLower.some((r) => r.includes('tsom') || r.includes('fasting')) && (dow === 3 || dow === 5)) ||
      rLower.some((r) => r.includes('vegan') || r.includes('plant_based') || r.includes('hudadi'));

    const allFoods = await NutritionCatalogService.loadActiveFoods(this.prisma);
    let eligible = FoodFilterService.filterEligibleFoods(
      allFoods, profileForRules, cleanPeriod, planDate,
    );
    // FoodFilterService already rejects dislikes by ID; also drop the dish being replaced.
    if (foodId) {
      const currentName = String(foodId).toLowerCase();
      eligible = eligible.filter((food) =>
        String(food.food_id) !== String(foodId) && !String(food.name).toLowerCase().includes(currentName),
      );
    }
    const ranked = FoodFilterService.scoreFoods(eligible, profileForRules, [], cleanPeriod).slice(0, 18);

    let ordered = ranked;
    let aiReason: string | undefined;
    if (DeepSeekNutritionService.isConfigured()) {
      const originalName = allFoods.find((f) => String(f.food_id) === String(foodId))?.name ||
        String(foodId || '');
      const ai = await this.deepseek.rankSwaps({
        mealPeriod: cleanPeriod,
        originalName,
        goal: String(profileForRules.goal || 'maintenance'),
        budget: String(profileForRules.daily_budget || 'medium'),
        restrictions: profileForRules.restrictions || [],
        currentSickness: profileForRules.current_sickness || [],
        candidates: ranked,
      });
      if (ai?.orderedIds?.length) {
        const byId = new Map(ranked.map((food) => [String(food.food_id), food]));
        const reordered = ai.orderedIds.map((id) => byId.get(id)).filter(Boolean) as any[];
        const seen = new Set(reordered.map((food) => String(food.food_id)));
        ordered = [...reordered, ...ranked.filter((food) => !seen.has(String(food.food_id)))];
        aiReason = ai.reason;
      }
    }

    const isBreakfast = cleanPeriod.includes('breakfast');
    const isSnack = cleanPeriod.includes('snack');
    const alternatives = ordered.map((food, index) => {
      const lower = String(food.name || '').toLowerCase();
      const serveWithInjera =
        !isBreakfast && !isSnack &&
        (String(food.vehicle_type) === 'injera' ||
          ['wot', 'wat', 'shiro', 'misir', 'tibs', 'kik', 'gomen', 'minchet', 'bozena']
            .some((kw) => lower.includes(kw))) &&
        !lower.includes('injera') && !lower.includes('beyaynetu');
      const baseAm = String(food.name_am || food.name);

      return {
        food_id: food.food_id,
        name: serveWithInjera ? `${food.name} (Served with Injera)` : food.name,
        nameAm: serveWithInjera && !baseAm.includes('እንጀራ')
          ? `${baseAm} (ከእንጀራ ጋር)`
          : baseAm,
        description: food.description || '',
        descriptionAm: food.description_am || food.description || '',
        calories: Math.round(Number(food.food_macronutrients?.calories_kcal || 150)),
        protein: Number((food.food_macronutrients?.protein_g || 5).toFixed(1)),
        carbs: Number((food.food_macronutrients?.carbs_g || 25).toFixed(1)),
        fat: Number((food.food_macronutrients?.fat_g || 3).toFixed(1)),
        portionName: serveWithInjera ? '1 plate (with 2 Teff Injeras)' : (food.food_portions?.find((p: any) => p.is_default)?.portion_name || '1 plate (350g)'),
        portionNameAm: serveWithInjera
          ? '1 ሳህን (ከ2 የጤፍ እንጀራ ጋር)'
          : (food.food_portions?.find((p: any) => p.is_default)?.portion_name_am || '1 ሳህን (350 ግ)'),
        price: Number(food.price_per_portion_etb) || 65,
        budget_tier: food.budget_tier || 'medium',
        spiceLevel: food.spice_level || 'mild',
        vehicleType: serveWithInjera ? 'injera' : (food.vehicle_type || 'none'),
        liked: likedIds.has(String(food.food_id)) ? true : null,
        emoji: NutritionSwapService.emojiFor(food.name),
        imageUrl: food.image_url,
        aiReason: index === 0 ? aiReason : undefined,
      };
    });

    return {
      success: true,
      mealPeriod: cleanPeriod,
      isFastingDay,
      isHalal,
      alternatives,
    };
  }
}
