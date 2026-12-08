import { Injectable, BadRequestException, ForbiddenException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class NutritionSwapService {
  constructor(private readonly prisma: PrismaService) {}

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

    if (targetUserId) {
      if (itemId) {
        await this.prisma.$executeRawUnsafe(
          `UPDATE "MealPlanItem" SET "isEaten" = $1
           WHERE (id = $2 OR "foodId"::text = $2)
             AND "mealPlanId" IN (SELECT id FROM "MealPlan" WHERE "userId" = $3::uuid AND date = $4::date)`,
          isEatenVal,
          String(itemId),
          targetUserId,
          targetDate,
        ).catch(() => {});
      }
      if (foodId) {
        await this.prisma.$executeRawUnsafe(
          `UPDATE "MealPlanItem" SET "isEaten" = $1
           WHERE "foodId"::text = $2
             AND "mealPlanId" IN (SELECT id FROM "MealPlan" WHERE "userId" = $3::uuid AND date = $4::date)`,
          isEatenVal,
          String(foodId),
          targetUserId,
          targetDate,
        ).catch(() => {});
      }
    } else if (itemId && mealPlanId) {
      await this.prisma.$executeRawUnsafe(
        `UPDATE "MealPlanItem" SET "isEaten" = $1 WHERE "mealPlanId" = $2 AND (id = $3 OR "foodId"::text = $3)`,
        isEatenVal,
        String(mealPlanId),
        String(itemId),
      ).catch(() => {});
    }
    if (foodName && (mealPlanId || targetUserId)) {
      const cleanName = String(foodName).split('(')[0].split('-')[0].trim().toLowerCase();
      if (mealPlanId) {
        await this.prisma.$executeRawUnsafe(
          `UPDATE "MealPlanItem" SET "isEaten" = $1 WHERE "mealPlanId" = $2 AND LOWER("foodName") LIKE $3`,
          isEatenVal,
          mealPlanId,
          `%${cleanName}%`,
        ).catch(() => {});
      } else if (targetUserId) {
        await this.prisma.$executeRawUnsafe(
          `UPDATE "MealPlanItem" SET "isEaten" = $1
           WHERE "mealPlanId" IN (SELECT id FROM "MealPlan" WHERE "userId" = $2::uuid AND date = $4::date)
             AND LOWER("foodName") LIKE $3`,
          isEatenVal,
          targetUserId,
          `%${cleanName}%`,
          targetDate,
        ).catch(() => {});
      }
    }

    if (isEatenVal && targetUserId) {
      await this.prisma.$executeRawUnsafe(
        `INSERT INTO daily_nutrition_logs (log_id, user_id, food_name, meal_type, calories, protein_g, carbs_g, fat_g, logged_at)
         VALUES (gen_random_uuid(), $1::uuid, $2, $3, $4, $5, $6, $7, NOW())`,
        targetUserId,
        foodName || 'Meal Item',
        mealType || 'meal',
        calories ? Number(calories) : 0,
        protein ? Number(protein) : 0,
        carbs ? Number(carbs) : 0,
        fat ? Number(fat) : 0,
      ).catch(() => {});
    } else if (!isEatenVal && targetUserId && foodName) {
      const cleanName = String(foodName).split('(')[0].split('-')[0].trim().toLowerCase();
      await this.prisma.$executeRawUnsafe(
        `DELETE FROM daily_nutrition_logs
         WHERE user_id = $1::uuid AND LOWER(food_name) LIKE $2
           AND (logged_at AT TIME ZONE 'Africa/Addis_Ababa')::date = $3::date`,
        targetUserId,
        `%${cleanName}%`,
        targetDate,
      ).catch(() => {});
    }

    return { success: true, itemId, eaten: isEatenVal };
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
        `SELECT f.food_id, f.name_am, f.price_per_portion_etb, fp.portion_name_am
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
        `SELECT f.food_id, f.name_am, f.price_per_portion_etb, fp.portion_name_am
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
        `INSERT INTO "MealPlanItem" (id, "mealPlanId", "mealType", "foodId", "foodName", "foodNameAm", "portionName", "portionNameAm", "priceEtb", quantity, calories, protein, carbs, fat, "vehicleType")
         VALUES ($1, $2, $3, $4::uuid, $5, $6, $7, $8, $9, 1, $10, $11, $12, $13, $14)`,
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
      );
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
        `INSERT INTO "MealPlanItem" (id, "mealPlanId", "mealType", "foodId", "foodName", "foodNameAm", "portionName", "portionNameAm", "priceEtb", quantity, calories, protein, carbs, fat, "vehicleType")
         VALUES ($1, $2, $3, $4::uuid, $5, $6, $7, $8, $9, 1, $10, $11, $12, $13, $14)`,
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
             "vehicleType" = $8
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

    let restrictions: string[] = [];
    let dailyBudget = 'medium';
    let dislikedFoods: string[] = [];
    let foodPrefs: any = {};
    const likedIds = new Set<string>();
    const dislikedIds = new Set<string>();

    if (targetUserId) {
      const [pRows, fbRows] = await Promise.all([
        this.prisma.$queryRawUnsafe<any[]>(
          `SELECT restrictions, daily_budget, disliked_foods, food_preferences FROM user_profiles WHERE user_id = $1::uuid`,
          targetUserId,
        ).catch(() => []),
        this.prisma.$queryRawUnsafe<any[]>(
          `SELECT item_id, reaction FROM user_feedback WHERE user_id = $1::uuid AND item_type = 'food'`,
          targetUserId,
        ).catch(() => []),
      ]);
      if (Array.isArray(pRows?.[0]?.restrictions)) restrictions = pRows[0].restrictions;
      if (pRows?.[0]?.daily_budget) dailyBudget = pRows[0].daily_budget;
      if (Array.isArray(pRows?.[0]?.disliked_foods)) dislikedFoods = pRows[0].disliked_foods;
      if (pRows?.[0]?.food_preferences) foodPrefs = pRows[0].food_preferences;
      for (const fb of fbRows || []) {
        if (fb.reaction === 'like') likedIds.add(fb.item_id);
        else if (fb.reaction === 'dislike') dislikedIds.add(fb.item_id);
      }
    }

    const planDate = date ? new Date(date) : new Date();
    const dow = planDate.getDay();
    const rLower = restrictions.map((r) => String(r).toLowerCase());
    const isFastingDay =
      (rLower.some((r) => r.includes('tsom') || r.includes('fasting')) && (dow === 3 || dow === 5)) ||
      rLower.some((r) => r.includes('vegan') || r.includes('plant_based') || r.includes('hudadi'));
    const isHalal = rLower.some((r) => r.includes('halal'));

    const cleanPeriod = String(mealPeriod || 'lunch').toLowerCase();
    const isBreakfast = cleanPeriod.includes('breakfast');
    const isSnack = cleanPeriod.includes('snack');

    const allFoods: any[] = [];
    for (let offset = 0; ; offset += 50) {
      const chunk = await this.prisma.$queryRawUnsafe<any[]>(`
        SELECT f.food_id, f.name, f.name_am,
               f.food_type, f.meal_type, f.budget_tier, f.price_per_portion_etb, f.spice_level, f.vehicle_type, f.image_url,
               COALESCE(fm.calories_kcal, 150) as calories,
               COALESCE(fm.protein_g, 5) as protein,
               COALESCE(fm.carbs_g, 25) as carbs,
               COALESCE(fm.fat_g, 3) as fat,
               COALESCE(fp.portion_name, '1 plate (350g)') as portion_name,
               COALESCE(fp.portion_name_am, '1 ሳህን (350 ግ)') as portion_name_am,
               COALESCE(fqm.nutrient_density_score, 70) as nutrient_density_score
        FROM foods f
        LEFT JOIN food_macronutrients fm ON f.food_id = fm.food_id
        LEFT JOIN food_quality_metrics fqm ON f.food_id = fqm.food_id
        LEFT JOIN LATERAL (
          SELECT portion_name, portion_name_am FROM food_portions WHERE food_id = f.food_id ORDER BY is_default DESC LIMIT 1
        ) fp ON true
        WHERE f.is_active = true
          AND COALESCE(f.food_type, 'cooked') NOT IN ('ingredient', 'spice', 'condiment')
        ORDER BY f.food_id ASC
        LIMIT 50 OFFSET ${Number(offset)}
      `);
      allFoods.push(...(chunk || []));
      if (!chunk || chunk.length < 50) break;
    }

    let candidateFoods = (allFoods || []).filter((f) => {
      if (dislikedIds.has(f.food_id)) return false;
      const ln = String(f.name || '').toLowerCase();
      if (dislikedFoods.some((d) => ln.includes(String(d || '').toLowerCase().trim()))) return false;
      const price = Number(f.price_per_portion_etb || 0);
      if (dailyBudget === 'low' && (f.budget_tier === 'high' || price > 160)) return false;
      return true;
    });

    if (foodId) {
      candidateFoods = candidateFoods.filter(
        (f) => f.food_id !== foodId && !String(f.name).toLowerCase().includes(String(foodId).toLowerCase()),
      );
    }

    if (isBreakfast) {
      candidateFoods = candidateFoods.filter((f) => {
        const lower = String(f.name).toLowerCase();
        return (
          f.meal_type === 'breakfast' ||
          ['kinche', 'chechebsa', 'bula', 'firfir', 'fitfit', 'ful', 'enkulal', 'egg', 'genfo', 'dabo', 'oat', 'ergo'].some((kw) =>
            lower.includes(kw),
          )
        );
      });
    } else if (isSnack) {
      candidateFoods = candidateFoods.filter((f) => {
        const lower = String(f.name).toLowerCase();
        return (
          f.meal_type === 'snack' ||
          ['kolo', 'lupin', 'gibto', 'soybean', 'nifro', 'ergo', 'yogurt', 'avocado', 'mango', 'banana', 'apple', 'smoothie'].some((kw) =>
            lower.includes(kw),
          ) ||
          Number(f.calories) <= 220
        );
      });
    } else {
      candidateFoods = candidateFoods.filter((f) => {
        const lower = String(f.name).toLowerCase();
        return (
          f.meal_type === 'lunch' ||
          f.meal_type === 'dinner' ||
          ['wot', 'wat', 'tibs', 'shiro', 'misir', 'kik', 'gomen', 'tikil', 'salata', 'fosolia', 'beyaynetu', 'minchet', 'asa', 'azifa', 'kikil'].some(
            (kw) => lower.includes(kw),
          )
        );
      });
    }

    if (isFastingDay) {
      const animalKws = ['meat', 'beef', 'chicken', 'doro', 'siga', 'tibs', 'kitfo', 'kurt', 'qanta', 'egg', 'enkulal', 'milk', 'cheese', 'ayib', 'fish', 'asa', 'yogurt', 'ergo', 'bozena', 'minchet', 'kikil', 'butter', 'kibe'];
      candidateFoods = candidateFoods.filter((f) => !animalKws.some((kw) => String(f.name).toLowerCase().includes(kw)));
    }
    if (isHalal) {
      const porkKws = ['pork', 'bacon', 'ham', 'swine', 'lard'];
      candidateFoods = candidateFoods.filter((f) => !porkKws.some((kw) => String(f.name).toLowerCase().includes(kw)));
    }

    // Score & rank alternatives by user preference + nutrient density + price fit
    candidateFoods.sort((a, b) => {
      const rank = (x: any) => {
        let s = Number(x.nutrient_density_score || 70);
        if (likedIds.has(x.food_id)) s += 25;
        if (foodPrefs?.spiceLevel && foodPrefs.spiceLevel !== 'any' && x.spice_level === foodPrefs.spiceLevel) s += 14;
        if (dailyBudget === 'low' && Number(x.price_per_portion_etb || 0) <= 95) s += 15;
        return s;
      };
      return rank(b) - rank(a);
    });

    const alternatives = candidateFoods.slice(0, 18).map((f) => {
      const lower = String(f.name).toLowerCase();
      let emoji = '🍲';
      if (lower.includes('kinche') || lower.includes('porridge') || lower.includes('genfo') || lower.includes('bula')) emoji = '🥣';
      else if (lower.includes('egg') || lower.includes('enkulal')) emoji = '🍳';
      else if (lower.includes('chechebsa') || lower.includes('pancake')) emoji = '🥞';
      else if (lower.includes('injera') || lower.includes('fitfit') || lower.includes('firfir')) emoji = '🫓';
      else if (lower.includes('salata') || lower.includes('salad') || lower.includes('azifa')) emoji = '🥗';
      else if (lower.includes('gomen') || lower.includes('cabbage')) emoji = '🥬';
      else if (lower.includes('tibs') || lower.includes('meat') || lower.includes('siga') || lower.includes('minchet')) emoji = '🥩';
      else if (lower.includes('doro') || lower.includes('chicken')) emoji = '🍗';
      else if (lower.includes('fish') || lower.includes('asa') || lower.includes('tilapia') || lower.includes('perch')) emoji = '🐟';
      else if (lower.includes('smoothie') || lower.includes('mango') || lower.includes('avocado')) emoji = '🥤';
      else if (lower.includes('kolo') || lower.includes('lupin') || lower.includes('soy')) emoji = '🥜';

      const serveWithInjera =
        !isBreakfast &&
        !isSnack &&
        (f.vehicle_type === 'injera' || ['wot', 'wat', 'shiro', 'misir', 'tibs', 'kik', 'gomen', 'minchet', 'bozena'].some((kw) => lower.includes(kw))) &&
        !lower.includes('injera') &&
        !lower.includes('beyaynetu');

      const formattedName = serveWithInjera ? `${f.name} (Served with Injera)` : f.name;
      const baseAm = f.name_am || f.name;
      const formattedNameAm = serveWithInjera && !String(baseAm).includes('እንጀራ')
        ? `${baseAm} (ከእንጀራ ጋር)`
        : baseAm;

      return {
        food_id: f.food_id,
        name: formattedName,
        nameAm: formattedNameAm,
        description: f.description || '',
        descriptionAm: f.description_am || '',
        calories: Math.round(Number(f.calories)),
        protein: Math.round(Number(f.protein) * 10) / 10,
        carbs: Math.round(Number(f.carbs) * 10) / 10,
        fat: Math.round(Number(f.fat) * 10) / 10,
        portionName: serveWithInjera ? '1 plate (with 2 Teff Injeras)' : f.portion_name,
        portionNameAm: serveWithInjera ? '1 ሳህን (ከ2 የጤፍ እንጀራ ጋር)' : (f.portion_name_am || f.portion_name),
        price: Number(f.price_per_portion_etb) || 65,
        budget_tier: f.budget_tier || 'low',
        spiceLevel: f.spice_level || 'mild',
        vehicleType: serveWithInjera ? 'injera' : (f.vehicle_type || 'none'),
        liked: likedIds.has(f.food_id) ? true : null,
        emoji,
        imageUrl: f.image_url,
      };
    });

    return {
      success: true,
      mealPeriod: cleanPeriod,
      isFastingDay,
      alternatives,
    };
  }
}
