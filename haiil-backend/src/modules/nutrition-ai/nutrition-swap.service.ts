import { Injectable, BadRequestException, ForbiddenException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { NutritionCatalogService } from './nutrition-catalog.service';
import { resolveCuratedCatalog, ResolvedCuratedFood, servingMacros } from './curated-catalog';
import { isFastingOrVeganDay } from './curated-planner.service';
import {
  findCuratedFood,
  listSwapAlternatives,
  normalizeText,
  validateRequestedSwap,
  type SwapCandidateContext,
} from './curated-swap.helper';
import {
  buildComposedFoodCandidate,
  composeMealSuggestions,
  isFoodAllowedForProfile,
  normalizeMealPeriod,
  type ComposedMealItem,
  type ComposerCatalog,
  type MealPeriod,
  type MealTarget,
} from './meal-composer.engine';
import {
  loadComposerCatalog,
  loadUserMealProfile,
  resolveUserMealTarget,
} from './meal-composer.service';
import { buildMealPlate } from './meal-plate';

@Injectable()
export class NutritionSwapService {
  private readonly logger = new Logger(NutritionSwapService.name);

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

  private assertOwnMember(authUser: any, targetUserId: string | null, action: string) {
    if (authUser?.role === 'member' && authUser?.id) {
      if (targetUserId && String(targetUserId) !== String(authUser.id)) {
        throw new ForbiddenException(`You can only ${action} your own meal plan.`);
      }
      if (!targetUserId) {
        throw new ForbiddenException(`You can only ${action} your own meal plan.`);
      }
    }
  }

  /** Parses a date/ISO string as an Addis calendar day, returning UTC midnight. */
  private parseAddisDate(input: any): { dateStr: string; date: Date } {
    let dateStr = this.getAddisDateStr(0);
    if (input) {
      if (typeof input === 'string') {
        const trimmed = input.trim();
        if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) dateStr = trimmed.slice(0, 10);
        else {
          const parsed = new Date(trimmed);
          if (!Number.isNaN(parsed.getTime())) {
            // Convert to Addis local date before taking YYYY-MM-DD.
            const addis = new Date(parsed.getTime() + 3 * 3600 * 1000);
            dateStr = addis.toISOString().slice(0, 10);
          }
        }
      } else {
        const parsed = new Date(input);
        if (!Number.isNaN(parsed.getTime())) {
          const addis = new Date(parsed.getTime() + 3 * 3600 * 1000);
          dateStr = addis.toISOString().slice(0, 10);
        }
      }
    }
    return { dateStr, date: new Date(`${dateStr}T00:00:00.000Z`) };
  }

  private mealMatches(itemMealType: any, period: any): boolean {
    const a = String(itemMealType || '').toLowerCase().trim();
    const b = String(period || '').toLowerCase().trim();
    if (!b) return true;
    if (a === b) return true;
    if (b === 'snack' && a.startsWith('snack')) return true;
    if (a === 'snack' && b.startsWith('snack')) return true;
    return false;
  }

  private async findPlanForDate(userId: string, date: Date) {
    const start = new Date(date);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);
    return this.prisma.mealPlan.findFirst({
      where: { userId, date: { gte: start, lt: end } },
      include: { items: true },
      orderBy: { date: 'asc' },
    });
  }

  private async loadProfileContext(targetUserId?: string | null) {
    const [profile, meta, feedbackRows] = await Promise.all([
      targetUserId
        ? this.prisma.user_profiles.findUnique({ where: { user_id: targetUserId } }).catch((error: any) => {
            this.logger.error(`Swap profile lookup failed: ${error?.message || error}`);
            return null;
          })
        : Promise.resolve(null),
      targetUserId
        ? NutritionCatalogService.loadProfileMeta(this.prisma, targetUserId)
        : Promise.resolve({}),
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
    return { profileForRules, likedIds };
  }

  private findPlanItem(
    items: any[],
    params: { foodId?: any; foodName?: any },
    mealPeriod: string,
    catalog: ResolvedCuratedFood[],
  ): any | null {
    const scoped = (items || []).filter((item) => this.mealMatches(item.mealType, mealPeriod));
    const { foodId, foodName } = params;
    const idStr = foodId !== undefined && foodId !== null ? String(foodId) : '';

    if (idStr) {
      const byId = scoped.find(
        (item) => String(item.id) === idStr || String(item.foodId) === idStr,
      );
      if (byId) return byId;
    }

    const curatedByName = foodName ? findCuratedFood(catalog, foodName) : null;
    if (foodName) {
      const wanted = normalizeText(foodName);
      const byName = scoped.find((item) => {
        const itemNorm = normalizeText(item.foodName);
        if (itemNorm === wanted) return true;
        if (itemNorm && wanted && (itemNorm.includes(wanted) || wanted.includes(itemNorm))) return true;
        if (curatedByName) {
          const itemCurated =
            findCuratedFood(catalog, item.foodId) || findCuratedFood(catalog, item.foodName);
          if (itemCurated && itemCurated.slug === curatedByName.slug) return true;
        }
        return false;
      });
      if (byName) return byName;
    }

    if (idStr) {
      const idCurated = findCuratedFood(catalog, idStr);
      if (idCurated) {
        const byCuratedId = scoped.find((item) => {
          const itemCurated =
            findCuratedFood(catalog, item.foodId) || findCuratedFood(catalog, item.foodName);
          return itemCurated && itemCurated.slug === idCurated.slug;
        });
        if (byCuratedId) return byCuratedId;
      }
    }
    return null;
  }

  private buildSwapContext(params: {
    catalog: ResolvedCuratedFood[];
    plan: any;
    currentItem: any | null;
    mealPeriod: string;
    currentFood: ResolvedCuratedFood | null;
    profile: any;
    date: Date;
    likedIds: Set<string>;
    queryFoodId?: any;
    queryFoodName?: any;
  }): SwapCandidateContext {
    const {
      catalog, plan, currentItem, mealPeriod, currentFood, profile, date, likedIds,
      queryFoodId, queryFoodName,
    } = params;
    const allItems: any[] = plan?.items || [];

    const companions: ResolvedCuratedFood[] = [];
    const companionSlugs = new Set<string>();
    if (currentItem) {
      for (const item of allItems) {
        if (item.id === currentItem.id) continue;
        if (!this.mealMatches(item.mealType, currentItem.mealType)) continue;
        const curated =
          findCuratedFood(catalog, item.foodId) ||
          findCuratedFood(catalog, item.foodName);
        if (curated && !companionSlugs.has(curated.slug)) {
          companionSlugs.add(curated.slug);
          companions.push(curated);
        }
      }
    }

    const usedSlugs = new Set<string>();
    const usedFoodIds = new Set<string>();
    const usedNames = new Set<string>();
    for (const item of allItems) {
      if (currentItem && item.id === currentItem.id) continue;
      if (item.foodId) usedFoodIds.add(String(item.foodId));
      if (item.foodName) usedNames.add(String(item.foodName));
      const curated =
        findCuratedFood(catalog, item.foodId) ||
        findCuratedFood(catalog, item.foodName);
      if (curated) {
        usedSlugs.add(curated.slug);
        usedFoodIds.add(curated.dbFoodId);
        usedNames.add(curated.name);
      }
    }
    // Never offer the food currently being replaced as its own alternative.
    if (currentFood) {
      usedSlugs.delete(currentFood.slug);
      usedFoodIds.delete(currentFood.dbFoodId);
    }

    const serving = currentFood ? servingMacros(currentFood) : null;
    const oldItem = {
      foodId: currentItem?.foodId || queryFoodId || currentFood?.dbFoodId,
      foodName: currentItem?.foodName || queryFoodName || currentFood?.name,
      mealPeriod: currentItem?.mealType || mealPeriod,
      calories: Number(currentItem?.calories) > 0
        ? Number(currentItem.calories)
        : serving?.calories,
      protein: Number(currentItem?.protein) > 0
        ? Number(currentItem.protein)
        : serving?.protein,
      carbs: Number(currentItem?.carbs) > 0
        ? Number(currentItem.carbs)
        : serving?.carbs,
      fat: Number(currentItem?.fat) > 0
        ? Number(currentItem.fat)
        : serving?.fat,
    };

    return {
      catalog,
      currentFood,
      oldItem,
      companions,
      usedSlugs: Array.from(usedSlugs),
      usedFoodIds: Array.from(usedFoodIds),
      usedNames: Array.from(usedNames),
      profile,
      date,
      likedIds,
      limit: 12,
    };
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

  private findCatalogFood(catalog: ComposerCatalog, ref: any) {
    if (ref === null || ref === undefined || ref === '') return null;
    const raw = String(ref).trim().toLowerCase();
    const norm = (value: any) =>
      String(value ?? '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
    const rawNorm = norm(ref);
    return (
      catalog.foods.find((food) => String(food.id).toLowerCase() === raw) ||
      catalog.foods.find(
        (food) =>
          norm(food.name) === rawNorm ||
          (food.name_am ? norm(food.name_am) === rawNorm : false),
      ) ||
      null
    );
  }

  /**
   * After a swap, rebuild the selected suggestion's plate from the current
   * meal items so GET /nutrition/plan serves the right plate image and prompt.
   */
  private async refreshSelectedPlate(planId: string, mealType: string): Promise<void> {
    const suggestion = await this.prisma.mealPlanSuggestion.findFirst({
      where: { mealPlanId: planId, mealType, selected: true },
    });
    if (!suggestion) return;
    const items = await this.prisma.mealPlanItem.findMany({
      where: { mealPlanId: planId, mealType },
    });
    if (!items.length) return;
    const plate = buildMealPlate(
      items.map((it: any, index: number) => ({
        foodId: String(it.foodId),
        name: it.foodName || 'Food',
        nameAm: it.foodNameAm || null,
        role: it.itemRole || (index === 0 ? 'main' : 'addon'),
        drinkable: it.itemRole === 'drink',
        portionName: it.portionName || null,
        servings: Number(it.quantity) || 1,
      })),
      { mealPeriod: mealType },
    );
    const payload =
      suggestion.payload &&
      typeof suggestion.payload === 'object' &&
      !Array.isArray(suggestion.payload)
        ? (suggestion.payload as Record<string, any>)
        : {};
    await this.prisma.mealPlanSuggestion.update({
      where: { id: suggestion.id },
      data: { payload: { ...payload, plate } as any },
    });
  }

  private roleForFood(food: any): 'main' | 'addon' | null {
    if (!food) return null;
    if (food.menu_role === 'simple_addon') return 'addon';
    if (food.menu_role === 'main_prepared' || food.menu_role === 'drinkable') return 'main';
    return null;
  }

  private itemToAlternative(item: ComposedMealItem, food: any, tier: string | null) {
    const round2 = (value: number | null) =>
      value === null || value === undefined ? null : Math.round(value * 100) / 100;
    return {
      food_id: item.foodId,
      foodId: item.foodId,
      slug: item.foodId,
      name: item.name,
      nameAm: item.nameAm || item.name,
      description: food?.description || '',
      descriptionAm: food?.description || '',
      category: item.category || '',
      kind: item.menuRole || item.role,
      isBase: false,
      calories: item.calories === null ? null : Math.round(item.calories),
      protein: item.protein === null ? null : Math.round(item.protein * 10) / 10,
      carbs: item.carbs === null ? null : Math.round(item.carbs * 10) / 10,
      fat: item.fat === null ? null : Math.round(item.fat * 10) / 10,
      fiber: item.fiber === null ? null : Math.round(item.fiber * 10) / 10,
      quantity: item.servings,
      portionName: item.portionName,
      portionNameAm: item.portionName,
      price: item.cost.known ? round2(item.cost.maxEtb) : null,
      priceMinEtb: item.cost.known ? round2(item.cost.minEtb) : null,
      priceMaxEtb: item.cost.known ? round2(item.cost.maxEtb) : null,
      budget_tier: tier,
      vehicleType: food?.vehicle_type || 'none',
      liked: null,
      emoji: '',
      imageUrl: item.imageUrl,
      servedWith: [] as string[],
      role: item.role,
      menuRole: item.menuRole,
      allergens: item.allergens,
      costKnown: item.cost.known,
    };
  }

  private async recalculatePlan(
    planId: string,
    userId: string,
  ): Promise<{ dailyTotals: any; costMin: number | null; costMax: number | null; budgetStatus: string }> {
    const rows = await this.prisma.$queryRawUnsafe<any[]>(
      `SELECT calories, protein, carbs, fat, fiber,
              COALESCE("priceMinEtb", "priceEtb") AS price_min,
              COALESCE("priceMaxEtb", "priceEtb") AS price_max
         FROM "MealPlanItem"
        WHERE "mealPlanId" = $1`,
      planId,
    );
    const num = (value: any) => {
      if (value === null || value === undefined) return null;
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : null;
    };
    const sum = (pick: (row: any) => number | null): number | null => {
      let total = 0;
      for (const row of rows || []) {
        const value = pick(row);
        if (value === null) return null;
        total += value;
      }
      return total;
    };
    const totalCalories = sum((row) => num(row.calories));
    const totalProtein = sum((row) => num(row.protein));
    const totalCarbs = sum((row) => num(row.carbs));
    const totalFat = sum((row) => num(row.fat));
    const dailyTotals = {
      calories: totalCalories === null ? null : Math.round(totalCalories),
      protein: totalProtein === null ? null : Math.round(totalProtein * 10) / 10,
      carbs: totalCarbs === null ? null : Math.round(totalCarbs * 10) / 10,
      fat: totalFat === null ? null : Math.round(totalFat * 10) / 10,
    };
    const rawMin = sum((row) => num(row.price_min));
    const rawMax = sum((row) => num(row.price_max));
    const costMin = rawMin === null ? null : Math.round(rawMin * 100) / 100;
    const costMax = rawMax === null ? null : Math.round(rawMax * 100) / 100;

    const profile = await loadUserMealProfile(this.prisma, userId);
    const dailyBudgetEtb = profile.dailyBudgetEtb;
    let budgetStatus = 'not_evaluated';
    if (dailyBudgetEtb && dailyBudgetEtb > 0) {
      if (costMin === null || costMax === null) budgetStatus = 'cost_unknown';
      else if (costMax <= dailyBudgetEtb + 1e-9) budgetStatus = 'within';
      else if (costMin > dailyBudgetEtb + 1e-9) budgetStatus = 'over';
      else budgetStatus = 'at_risk';
    }
    await this.prisma.$executeRawUnsafe(
      `UPDATE "MealPlan"
          SET "totalCalories" = $1, "totalProtein" = $2, "totalCarbs" = $3, "totalFat" = $4,
              "estimatedCostMinEtb" = $5, "estimatedCostMaxEtb" = $6,
              "budgetEtb" = $7, "budgetStatus" = $8, "updatedAt" = NOW()
        WHERE id = $9`,
      dailyTotals.calories,
      dailyTotals.protein,
      dailyTotals.carbs,
      dailyTotals.fat,
      costMin,
      costMax,
      dailyBudgetEtb,
      budgetStatus,
      planId,
    );
    return { dailyTotals, costMin, costMax, budgetStatus };
  }

  /**
   * Server-authoritative swap using the same active, database-backed nutrition
   * catalog and recipe engine as plan generation. Client-sent nutrition values
   * are ignored; portions, macros and cost ranges are recomputed on the server.
   */
  async swapMeal(body: any, authUser?: any) {
    const { userId, contact, date, mealPeriod, oldFoodId, oldFoodName, newFood } = body || {};
    if (!newFood) throw new BadRequestException('No valid swap: newFood payload is required.');

    let targetUserId = await this.resolveUserId(userId, contact);
    if (!targetUserId && authUser?.role === 'member' && authUser?.id) {
      targetUserId = authUser.id;
    }
    this.assertOwnMember(authUser, targetUserId, 'modify');
    if (!targetUserId) throw new BadRequestException('User ID or Contact required');

    const { dateStr, date: planDate } = this.parseAddisDate(date);
    const mealPeriodValue: MealPeriod = normalizeMealPeriod(mealPeriod || 'breakfast');

    const [plan, { catalog }, context] = await Promise.all([
      this.findPlanForDate(targetUserId, planDate),
      loadComposerCatalog(this.prisma),
      loadUserMealProfile(this.prisma, targetUserId),
    ]);
    if (!plan) {
      throw new BadRequestException(
        `No valid swap: no meal plan exists for ${dateStr}. Generate a plan first.`,
      );
    }

    const mealItems = (plan.items || []).filter((item: any) =>
      this.mealMatches(item.mealType, mealPeriodValue),
    );
    const idStr = oldFoodId !== undefined && oldFoodId !== null ? String(oldFoodId) : '';
    let currentItem =
      (idStr &&
        mealItems.find(
          (item: any) => String(item.id) === idStr || String(item.foodId) === idStr,
        )) ||
      null;
    if (!currentItem && oldFoodName) {
      const wanted = String(oldFoodName).trim().toLowerCase();
      currentItem =
        mealItems.find((item: any) => String(item.foodName || '').trim().toLowerCase() === wanted) ||
        mealItems.find((item: any) =>
          String(item.foodName || '').toLowerCase().includes(wanted.split('(')[0].trim()),
        ) ||
        null;
    }
    if (!currentItem) currentItem = mealItems[0] || null;
    if (!currentItem) {
      throw new BadRequestException(
        `No valid swap: no meal item found for "${mealPeriodValue}" on ${dateStr}.`,
      );
    }

    const currentFood =
      this.findCatalogFood(catalog, currentItem.foodId) ||
      this.findCatalogFood(catalog, currentItem.foodName);
    const oldRole: 'main' | 'addon' =
      currentItem.itemRole === 'addon' || currentItem.itemRole === 'main'
        ? currentItem.itemRole
        : this.roleForFood(currentFood) || 'main';

    const refs = [
      newFood.foodId,
      newFood.food_id,
      newFood.slug,
      newFood.id,
      newFood.name,
      newFood.foodName,
    ];
    let candidateFood: any = null;
    for (const ref of refs) {
      const found = this.findCatalogFood(catalog, ref);
      if (found) {
        candidateFood = found;
        break;
      }
    }
    if (!candidateFood) {
      throw new BadRequestException(
        'No valid swap: selected food is not part of the active verified meal catalog.',
      );
    }
    if (String(candidateFood.id) === String(currentItem.foodId)) {
      throw new BadRequestException('No valid swap: that is already the current food.');
    }
    const candidateRole = this.roleForFood(candidateFood);
    if (!candidateRole || candidateRole !== oldRole) {
      throw new BadRequestException(
        `No valid swap: ${candidateFood.name} cannot replace this ${oldRole} item.`,
      );
    }
    const candidateCalc = catalog.calculation.items[candidateFood.id];
    if (!candidateCalc) {
      throw new BadRequestException(
        `No valid swap: ${candidateFood.name} has no verified nutrition calculation.`,
      );
    }
    if (!isFoodAllowedForProfile(candidateFood, candidateCalc, context.profile, mealPeriodValue, planDate)) {
      throw new BadRequestException(
        `No valid swap: ${candidateFood.name} is excluded by your meal period, restrictions, allergies, dislikes or preparation settings.`,
      );
    }
    if (
      candidateRole === 'main' &&
      candidateFood.menu_role === 'drinkable' &&
      mealPeriodValue !== 'snack' &&
      candidateFood.meal_replacement_allowed !== true
    ) {
      throw new BadRequestException(
        `No valid swap: ${candidateFood.name} is a drink and cannot replace a full meal.`,
      );
    }
    if (candidateRole === 'main' && candidateFood.menu_role !== 'drinkable' && !candidateCalc.recipe) {
      throw new BadRequestException(
        `No valid swap: ${candidateFood.name} has no verified recipe/serving data.`,
      );
    }

    const factor = 1;
    const candidate = buildComposedFoodCandidate(catalog, candidateFood, candidateRole, factor);
    if (!candidate) {
      throw new BadRequestException(
        `No valid swap: ${candidateFood.name} has no verified serving or cost data.`,
      );
    }

    const replaced = {
      id: currentItem.id,
      foodId: currentItem.foodId,
      foodName: currentItem.foodName,
    };
    const priceEtb = candidate.cost.known ? candidate.cost.maxEtb : null;
    const priceMin = candidate.cost.known ? candidate.cost.minEtb : null;
    const priceMax = candidate.cost.known ? candidate.cost.maxEtb : null;
    const nutritionComplete = Object.values(candidate.nutrients.macros).every(
      (value) => value !== null && value !== undefined,
    ) && Object.values(candidate.nutrients.micros).every(
      (value) => value !== null && value !== undefined,
    );

    await this.prisma.$executeRawUnsafe(
      `UPDATE "MealPlanItem"
       SET "foodId" = $1::uuid,
           "foodName" = $2,
           "foodNameAm" = $3,
           "portionName" = $4,
           "portionNameAm" = $5,
           "priceEtb" = $6,
           "vehicleType" = $7,
           quantity = $8,
           calories = $9,
           protein = $10,
           carbs = $11,
           fat = $12,
           "imageUrl" = $13,
           "itemRole" = $14,
           fiber = $15,
           "priceMinEtb" = $16,
           "priceMaxEtb" = $17,
           "nutritionComplete" = $18,
           "isEaten" = false
       WHERE id = $19`,
      candidate.foodId,
      candidate.name,
      candidate.nameAm,
      candidate.portionName,
      candidate.portionName,
      priceEtb,
      (candidateFood as any).vehicle_type || 'none',
      factor,
      candidate.calories,
      candidate.protein,
      candidate.carbs,
      candidate.fat,
      candidate.imageUrl,
      candidate.drinkable ? 'drink' : candidateRole,
      candidate.fiber,
      priceMin,
      priceMax,
      nutritionComplete,
      currentItem.id,
    );

    const recalculated = await this.recalculatePlan(plan.id, targetUserId);
    await this.refreshSelectedPlate(plan.id, currentItem.mealType);

    await this.recordSwapPreference(
      targetUserId,
      currentItem.foodId ? String(currentItem.foodId) : undefined,
      currentItem.foodName ? String(currentItem.foodName) : undefined,
      candidate.foodId,
    );

    const alternative = this.itemToAlternative(candidate, candidateFood, context.profile.dailyBudgetTier ?? null);
    const item = {
      id: currentItem.id,
      mealPlanId: plan.id,
      mealType: currentItem.mealType,
      foodId: candidate.foodId,
      foodName: candidate.name,
      foodNameAm: candidate.nameAm,
      portionName: candidate.portionName,
      portionNameAm: candidate.portionName,
      priceEtb,
      priceMinEtb: priceMin,
      priceMaxEtb: priceMax,
      vehicleType: (candidateFood as any).vehicle_type || 'none',
      quantity: factor,
      calories: candidate.calories,
      protein: candidate.protein,
      carbs: candidate.carbs,
      fat: candidate.fat,
      fiber: candidate.fiber,
      itemRole: candidate.drinkable ? 'drink' : candidateRole,
      nutritionComplete,
      imageUrl: candidate.imageUrl,
      isEaten: false,
    };

    return {
      success: true,
      message: 'Meal swapped and persisted successfully.',
      planId: plan.id,
      updatedItemId: currentItem.id,
      item,
      alternative,
      replacedItem: replaced,
      dailyTotals: recalculated.dailyTotals,
      estimatedCostMinEtb: recalculated.costMin,
      estimatedCostMaxEtb: recalculated.costMax,
      budgetStatus: recalculated.budgetStatus,
    };
  }

  async getSwapAlternatives(query: any, authUser?: any) {
    const { mealPeriod, foodId, foodName, contact, userId, date } = query || {};
    let targetUserId = await this.resolveUserId(userId, contact);
    if (!targetUserId && authUser?.role === 'member' && authUser?.id) {
      targetUserId = authUser.id;
    }
    this.assertOwnMember(authUser, targetUserId, 'access');

    const mealPeriodValue: MealPeriod = normalizeMealPeriod(mealPeriod || 'lunch');
    const { dateStr, date: planDate } = this.parseAddisDate(date);

    const [plan, { catalog }, context] = await Promise.all([
      targetUserId ? this.findPlanForDate(targetUserId, planDate) : Promise.resolve(null),
      loadComposerCatalog(this.prisma),
      targetUserId
        ? loadUserMealProfile(this.prisma, targetUserId)
        : Promise.resolve({
            profile: { restrictions: [] as string[] } as any,
            mealBudgetEtb: null as number | null,
            dailyBudgetEtb: null as number | null,
          }),
    ]);

    const currentItem = plan
      ? (plan.items || []).find(
          (item: any) =>
            this.mealMatches(item.mealType, mealPeriodValue) &&
            ((foodId && (String(item.id) === String(foodId) || String(item.foodId) === String(foodId))) ||
              (foodName &&
                String(item.foodName || '').toLowerCase().includes(
                  String(foodName).split('(')[0].trim().toLowerCase(),
                ))),
        ) ||
        (plan.items || []).find((item: any) => this.mealMatches(item.mealType, mealPeriodValue)) ||
        null
      : null;

    const currentFood =
      (currentItem
        ? this.findCatalogFood(catalog, currentItem.foodId) ||
          this.findCatalogFood(catalog, currentItem.foodName)
        : null) ||
      this.findCatalogFood(catalog, foodId) ||
      this.findCatalogFood(catalog, foodName);
    const oldRole: 'main' | 'addon' =
      currentItem?.itemRole === 'addon' || currentItem?.itemRole === 'main'
        ? currentItem.itemRole
        : this.roleForFood(currentFood) || 'main';

    let target: MealTarget = { calories: 500, protein: 25 };
    let share = 0.3;
    if (targetUserId) {
      try {
        const resolved = await resolveUserMealTarget(this.prisma, targetUserId, mealPeriodValue);
        target = resolved.target;
        share = resolved.dailyBudgetShare;
      } catch {
        // No profile: use neutral target above.
      }
    }
    const mealBudgetEtb =
      context.mealBudgetEtb ??
      (context.dailyBudgetEtb !== null ? context.dailyBudgetEtb * share : null);

    const alternatives: any[] = [];
    const mealSuggestions: any[] = [];

    if (oldRole === 'main') {
      const composeResult = composeMealSuggestions(catalog, {
        mealPeriod: mealPeriodValue,
        target,
        budget: {
          mealBudgetEtb,
          tier: context.profile.dailyBudgetTier ?? null,
        },
        profile: context.profile,
        date: planDate,
        maxSuggestions: 3,
        maxAddons: 0,
        optimizePortions: true,
        excludeMainIds: currentFood ? [String(currentFood.id)] : [],
      });
      for (const suggestion of composeResult.suggestions) {
        const food = catalog.foods.find((f) => String(f.id) === String(suggestion.main.foodId));
        alternatives.push(
          this.itemToAlternative(
            suggestion.main,
            food,
            context.profile.dailyBudgetTier ?? null,
          ),
        );
        mealSuggestions.push(suggestion);
      }
    } else {
      const usedToday = new Set<string>();
      for (const item of plan?.items || []) {
        if (currentItem && item.id === currentItem.id) continue;
        if (item.foodId) usedToday.add(String(item.foodId));
      }
      const currentCategory = currentFood?.category ?? null;
      const candidateRows: Array<{ item: ComposedMealItem; food: any }> = [];
      for (const food of catalog.foods) {
        if (food.menu_role !== 'simple_addon') continue;
        if (currentFood && String(food.id) === String(currentFood.id)) continue;
        if (usedToday.has(String(food.id))) continue;
        const calc = catalog.calculation.items[food.id];
        if (!calc) continue;
        if (!isFoodAllowedForProfile(food, calc, context.profile, mealPeriodValue, planDate)) {
          continue;
        }
        const built = buildComposedFoodCandidate(catalog, food, 'addon', 1);
        if (!built) continue;
        candidateRows.push({ item: built, food });
      }
      candidateRows.sort((a, b) => {
        const aSame = currentCategory && a.food.category === currentCategory ? 0 : 1;
        const bSame = currentCategory && b.food.category === currentCategory ? 0 : 1;
        if (aSame !== bSame) return aSame - bSame;
        const aCost = a.item.cost.known ? a.item.cost.maxEtb ?? Number.POSITIVE_INFINITY : Number.POSITIVE_INFINITY;
        const bCost = b.item.cost.known ? b.item.cost.maxEtb ?? Number.POSITIVE_INFINITY : Number.POSITIVE_INFINITY;
        if (aCost !== bCost) return aCost - bCost;
        return a.food.name.localeCompare(b.food.name);
      });
      for (const row of candidateRows.slice(0, 8)) {
        alternatives.push(
          this.itemToAlternative(
            row.item,
            row.food,
            context.profile.dailyBudgetTier ?? null,
          ),
        );
      }
    }

    const profileForRules: any = { restrictions: context.profile.restrictions ?? [] };
    const isFastingDay = isFastingOrVeganDay(profileForRules, planDate);
    const isHalal = (profileForRules.restrictions || []).some((restriction: string) =>
      String(restriction).toLowerCase().includes('halal'),
    );

    const currentDto = currentFood
      ? {
          slug: currentFood.id,
          foodId: currentFood.id,
          name: currentFood.name,
          nameAm: currentFood.name_am || currentFood.name,
          isBase: false,
          menuRole: currentFood.menu_role,
        }
      : null;

    return {
      success: true,
      mealPeriod: mealPeriodValue,
      date: dateStr,
      isFastingDay,
      isHalal,
      current: currentDto,
      alternatives,
      mealSuggestions,
      message:
        alternatives.length > 0
          ? undefined
          : 'No valid swap available for this meal today. Try another meal or regenerate your plan.',
    };
  }
}
