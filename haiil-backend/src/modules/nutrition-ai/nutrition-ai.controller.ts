import { Controller, Post, Put, Get, Query, Body, HttpException, HttpStatus, Param, Req, Headers, Logger } from '@nestjs/common';
import { NutritionAIService } from './nutrition-ai.service';
import { NutritionSwapService } from './nutrition-swap.service';
import { PrismaService } from '../../prisma.service';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { assertOwnUserId } from '../../common/utils/ownership.util';
import { normalizeMealPeriod, type MealPeriod, type MealTarget } from './meal-composer.engine';
import { buildMealPlate, mealPlateMatchesItems } from './meal-plate';
import {
  composeMealsForUser,
  composeMealsFromDatabase,
  resolveUserMealTarget,
} from './meal-composer.service';

const MEMBER_ROLES = ['member', 'gym_admin', 'superadmin'] as const;

@Controller('nutrition')
export class NutritionAIController {
  private readonly logger = new Logger(NutritionAIController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly swapService: NutritionSwapService,
  ) {}

  private async resolveUserByContact(contact?: string) {
    const clean = String(contact || '').trim();
    if (!clean) return null;
    const altPhone = clean.startsWith('+251')
      ? '0' + clean.slice(4)
      : clean.startsWith('0')
        ? '+251' + clean.slice(1)
        : clean;
    return this.prisma.app_users.findFirst({
      where: {
        OR: [
          { phone: clean },
          { phone: altPhone },
          { email: { equals: clean, mode: 'insensitive' } },
        ],
      },
    });
  }

  private assertMemberUserMatch(req: any, resolvedUserId?: string) {
    assertOwnUserId(req?.user, resolvedUserId, 'You can only access your own nutrition plan.');
  }

  /**
   * Triggers the generation of a 7-day meal plan for a specific user.
   */
  @Roles(...MEMBER_ROLES)
  @Post('generate')
  async generateWeeklyPlan(
    @Body() body: { userId?: string; phone?: string; contact?: string; regenerate?: boolean | string; seed?: number | string },
    @Req() req: any,
  ) {
    try {
      let finalUserId = body.userId;
      const contactStr = body.contact || body.phone;
      if (!finalUserId && contactStr) {
        const user = await this.resolveUserByContact(contactStr);
        if (user) finalUserId = user.user_id;
      }
      if (!finalUserId && req?.user?.role === 'member' && req?.user?.id) {
        finalUserId = req.user.id;
      }
      this.assertMemberUserMatch(req, finalUserId);

      if (!finalUserId) {
        throw new HttpException('User ID or contact is required', HttpStatus.BAD_REQUEST);
      }

      const regenerate = body.regenerate === true || String(body.regenerate) === 'true';
      await NutritionAIService.generateWeeklyPlan(this.prisma, finalUserId, {
        regenerate,
        seed: body.seed,
      });

      return {
        success: true,
        message: '7-day meal plan generated successfully.',
      };
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      console.error('[NutritionAIController] Error generating plan:', error);
      throw new HttpException(error.message || 'Internal Server Error', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  /**
   * Fetches the user's meal plan for a specific date (or today in Addis Ababa).
   */
  @Roles(...MEMBER_ROLES)
  @Get('plan')
  async getMealPlan(
    @Query('userId') userId?: string,
    @Query('phone') phone?: string,
    @Query('contact') contact?: string,
    @Query('date') dateString?: string,
    @Req() req?: any,
  ) {
    try {
      let finalUserId = userId;
      const contactStr = contact || phone;
      if (!finalUserId && contactStr) {
        const user = await this.resolveUserByContact(contactStr);
        if (user) finalUserId = user.user_id;
      }
      if (!finalUserId && req?.user?.role === 'member' && req?.user?.id) {
        finalUserId = req.user.id;
      }
      this.assertMemberUserMatch(req, finalUserId);

      if (!finalUserId) {
        throw new HttpException('User not found for meal plan lookup', HttpStatus.NOT_FOUND);
      }

      const addisToday = new Date(Date.now() + 3 * 3600 * 1000).toISOString().split('T')[0];
      const dateIso = dateString ? String(dateString).split('T')[0] : addisToday;
      const startOfDay = new Date(`${dateIso}T00:00:00.000Z`);
      const endOfDay = new Date(startOfDay);
      endOfDay.setUTCDate(endOfDay.getUTCDate() + 1);

      let plan = await this.prisma.mealPlan.findFirst({
        where: {
          userId: finalUserId,
          date: { gte: startOfDay, lt: endOfDay },
        },
        include: {
          items: true,
          suggestions: { orderBy: { rank: 'asc' } },
        },
        orderBy: { date: 'asc' },
      });

      if (!plan) {
        await NutritionAIService.generateWeeklyPlan(this.prisma, finalUserId).catch((error: any) => {
          this.logger.error(`Plan generation for user ${finalUserId} failed: ${error?.message || error}`);
        });
        plan = await this.prisma.mealPlan.findFirst({
          where: {
            userId: finalUserId,
            date: { gte: startOfDay, lt: endOfDay },
          },
          include: {
            items: true,
            suggestions: { orderBy: { rank: 'asc' } },
          },
          orderBy: { date: 'asc' },
        });
      }

      if (!plan) {
        return {
          success: true,
          plan: null,
          message: 'No meal plan found for this date.',
        };
      }

      // Hydrate bilingual names, portions, prices & user feedback reaction on every MealPlanItem
      const itemFoodIds = Array.from(new Set((plan.items || []).map((i: any) => i.foodId).filter(Boolean)));
      const [foodMetaRows, feedbackRows, profRows] = await Promise.all([
        itemFoodIds.length > 0
          ? this.prisma.$queryRawUnsafe<any[]>(
              `SELECT f.food_id, f.name,
                      COALESCE(NULLIF(to_jsonb(f)->>'name_am', ''), f.name) AS name_am,
                      (to_jsonb(f)->>'price_per_portion_etb')::float AS price_per_portion_etb,
                      COALESCE(NULLIF(to_jsonb(f)->>'spice_level', ''), 'mild') AS spice_level,
                      COALESCE(NULLIF(to_jsonb(f)->>'vehicle_type', ''), 'none') AS vehicle_type,
                      to_jsonb(f)->>'image_url' AS image_url,
                      fp.portion_name as default_portion_en, fp.portion_name_am as default_portion_am
               FROM foods f
               LEFT JOIN LATERAL (
                 SELECT portion_name, COALESCE(NULLIF(to_jsonb(fp)->>'portion_name_am', ''), fp.portion_name) AS portion_name_am
                    FROM food_portions fp WHERE fp.food_id = f.food_id ORDER BY fp.is_default DESC LIMIT 1
               ) fp ON true
               WHERE f.food_id::text = ANY($1::text[])`,
              itemFoodIds,
            ).catch((error: any) => {
              this.logger.error(`Meal plan hydration query failed: ${error?.message || error}`);
              return [];
            })
          : Promise.resolve([]),
        this.prisma.user_feedback.findMany({
          where: { user_id: finalUserId, item_type: 'food' },
          select: { item_id: true, reaction: true },
        }).catch((error: any) => {
          this.logger.error(`Food feedback lookup failed: ${error?.message || error}`);
          return [];
        }),
        this.prisma.$queryRawUnsafe<any[]>(
          `SELECT up.daily_budget, up.restrictions, up.disliked_foods,
                  (to_jsonb(up)->>'daily_budget_etb')::float AS daily_budget_etb,
                  (to_jsonb(up)->>'meal_budget_etb')::float AS meal_budget_etb,
                  COALESCE((to_jsonb(up)->>'food_preferences')::jsonb, '{}'::jsonb) AS food_preferences
             FROM user_profiles up WHERE up.user_id = $1::uuid LIMIT 1`,
          finalUserId,
        ).catch((error: any) => {
          this.logger.error(`Profile metadata lookup failed: ${error?.message || error}`);
          return [];
        }),
      ]);

      const metaById = new Map<string, any>();
      for (const r of foodMetaRows || []) metaById.set(String(r.food_id), r);
      const reactionById = new Map<string, string>();
      const likedFoodIds: string[] = [];
      for (const fb of feedbackRows || []) {
        reactionById.set(String(fb.item_id), fb.reaction);
        if (fb.reaction === 'like') likedFoodIds.push(fb.item_id);
      }

      const isEnginePlan = Boolean(
        (plan as any).budgetStatus ||
          (plan as any).nutritionCompleteness ||
          (plan as any).estimatedCostMinEtb !== null ||
          (plan as any).estimatedCostMaxEtb !== null,
      );
      const hydratedItems = (plan.items || []).map((it: any) => {
        const meta = metaById.get(String(it.foodId));
        const hasInjeraEn = /\(Served with Injera\)/i.test(String(it.foodName || ''));
        const hasDaboEn = /\(Served with 2 Dabo\)/i.test(String(it.foodName || ''));
        let resolvedAm = it.foodNameAm;
        if (!resolvedAm || !/[\u1200-\u137F]/.test(String(resolvedAm))) {
          const baseAm = meta?.name_am || meta?.name || it.foodName;
          if (hasInjeraEn && baseAm && !String(baseAm).includes('እንጀራ')) resolvedAm = `${baseAm} (ከእንጀራ ጋር)`;
          else if (hasDaboEn && baseAm && !String(baseAm).includes('ዳቦ')) resolvedAm = `${baseAm} (ከ2 ዳቦ ጋር)`;
          else resolvedAm = baseAm;
        }
        let resolvedPortionAm = it.portionNameAm || meta?.default_portion_am || it.portionName;
        if (hasInjeraEn && !it.portionNameAm) resolvedPortionAm = '1 ሳህን (ከ2 የጤፍ እንጀራ ጋር)';
        if (hasDaboEn && !it.portionNameAm) resolvedPortionAm = '1 ሳህን (ከ2 ዳቦ ጋር)';
        const fbAction = reactionById.get(String(it.foodId));
        const storedPrice =
          it.priceEtb !== null && it.priceEtb !== undefined && Number.isFinite(Number(it.priceEtb))
            ? Number(it.priceEtb)
            : null;
        const fallbackPrice =
          meta?.price_per_portion_etb !== null && meta?.price_per_portion_etb !== undefined
            ? Number(meta.price_per_portion_etb)
            : null;
        return {
          ...it,
          foodName: meta?.name && !hasInjeraEn && !hasDaboEn && /Updated/i.test(String(it.foodName || ''))
            ? meta.name
            : it.foodName,
          foodNameAm: resolvedAm,
          portionNameAm: resolvedPortionAm,
          priceEtb: storedPrice !== null ? storedPrice : isEnginePlan ? null : fallbackPrice,
          imageUrl: it.imageUrl || meta?.image_url || null,
          vehicleType: it.vehicleType || meta?.vehicle_type || 'none',
          spiceLevel: meta?.spice_level || 'mild',
          liked: fbAction === 'like' ? true : fbAction === 'dislike' ? false : null,
        };
      });

      // One plate per meal: main + add-ons on one plate, drink on the table.
      // Stored suggestion payloads carry the canonical plate from generation;
      // older plans fall back to deriving the same descriptor from items.
      const selectedSuggestionByMeal = new Map<string, any>();
      for (const suggestion of (plan as any).suggestions || []) {
        if (suggestion?.selected) {
          selectedSuggestionByMeal.set(String(suggestion.mealType || ''), suggestion);
        }
      }
      const mealTypes = Array.from(
        new Set(hydratedItems.map((it: any) => String(it.mealType || ''))),
      );
      const plates = mealTypes.map((mealType) => {
        const periodItems = hydratedItems
          .filter((it: any) => String(it.mealType || '') === mealType)
          .map((it: any, index: number) => ({
            ...it,
            itemRole: it.itemRole || (index === 0 ? 'main' : 'addon'),
          }));
        const storedPlate = selectedSuggestionByMeal.get(mealType)?.payload?.plate;
        const plateInputs = periodItems.map((it: any, index: number) => {
          const role =
            it.itemRole === 'drink' || it.itemRole === 'main' || it.itemRole === 'addon'
              ? it.itemRole
              : index === 0
                ? 'main'
                : 'addon';
          return {
            foodId: String(it.foodId),
            name: it.foodName || 'Food',
            nameAm: it.foodNameAm || null,
            role,
            drinkable: role === 'drink',
            portionName: it.portionName || null,
            servings: Number(it.quantity) || 1,
          };
        });
        // A stored plate is trusted only when it still matches the current
        // meal items. Any swap or edit forces a fresh plate descriptor.
        const plate =
          storedPlate &&
          typeof storedPlate === 'object' &&
          mealPlateMatchesItems(storedPlate, plateInputs)
            ? storedPlate
            : buildMealPlate(plateInputs, { mealPeriod: mealType });
        return { mealType, ...plate };
      });
      const plateByMeal = new Map(plates.map((plate) => [plate.mealType, plate]));
      const hydratedItemsWithPlate = hydratedItems.map((it: any) => {
        const plate = plateByMeal.get(String(it.mealType || ''));
        return plate
          ? {
              ...it,
              plateKey: plate.key,
              plateTitle: plate.title,
              plateImageUrl: plate.imageUrl || null,
            }
          : it;
      });

      const prof = profRows?.[0] || {};
      return {
        success: true,
        plan: {
          ...plan,
          items: hydratedItemsWithPlate,
          plates,
        },
        preferences: {
          dailyBudget: prof.daily_budget || 'medium',
          dailyBudgetEtb: prof.daily_budget_etb ?? null,
          mealBudgetEtb: prof.meal_budget_etb ?? null,
          restrictions: prof.restrictions || [],
          dislikedFoods: prof.disliked_foods || [],
          foodPreferences: prof.food_preferences || {},
          likedFoodIds,
        },
      };
    } catch (error: any) {
      console.error('[NutritionAIController] Error fetching plan:', error);
      throw new HttpException(error.message || 'Internal Server Error', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  private assertAdminEngineKey(key?: string) {
    const expected = process.env.NUTRITION_ADMIN_API_KEY;
    if (expected && String(key || '') !== expected) {
      throw new HttpException('Invalid admin engine key', HttpStatus.FORBIDDEN);
    }
  }

  /**
   * Canonical database-backed meal suggestions for the signed-in member.
   * Returns 1-3 ranked suggestions with portions, nutrition, cost range and
   * explicit budget/missing-data status.
   */
  @Roles(...MEMBER_ROLES)
  @Post('suggestions')
  async getMealSuggestions(@Body() body: any, @Req() req: any) {
    try {
      let finalUserId =
        body?.userId ||
        (req?.user?.role === 'member' && req?.user?.id ? req.user.id : undefined);
      const contactStr = body?.contact || body?.phone;
      if (!finalUserId && contactStr) {
        const user = await this.resolveUserByContact(contactStr);
        if (user) finalUserId = user.user_id;
      }
      this.assertMemberUserMatch(req, finalUserId);
      if (!finalUserId) {
        throw new HttpException('User ID or contact is required', HttpStatus.BAD_REQUEST);
      }

      const mealPeriod: MealPeriod = normalizeMealPeriod(body?.mealPeriod || 'lunch');
      const rawTarget = body?.target || {};
      const hasExplicitTarget =
        Number(rawTarget.calories) > 0 && Number(rawTarget.protein) > 0;
      const resolved = hasExplicitTarget
        ? null
        : await resolveUserMealTarget(this.prisma, finalUserId, mealPeriod);
      const target: MealTarget = hasExplicitTarget
        ? {
            calories: Number(rawTarget.calories),
            protein: Number(rawTarget.protein),
            carbs:
              rawTarget.carbs === undefined || rawTarget.carbs === null
                ? null
                : Number(rawTarget.carbs),
            fat:
              rawTarget.fat === undefined || rawTarget.fat === null
                ? null
                : Number(rawTarget.fat),
            fiber:
              rawTarget.fiber === undefined || rawTarget.fiber === null
                ? null
                : Number(rawTarget.fiber),
          }
        : resolved!.target;

      const result = await composeMealsForUser(this.prisma, finalUserId, {
        mealPeriod,
        target,
        date: body?.date ?? null,
        maxSuggestions: body?.maxSuggestions ?? 3,
        maxAddons: body?.maxAddons ?? 2,
        optimizePortions: body?.optimizePortions !== false,
        mealBudgetEtb: body?.mealBudgetEtb ?? null,
        dailyBudgetShare:
          body?.dailyBudgetShare ?? resolved?.dailyBudgetShare ?? null,
        excludeMainIds: Array.isArray(body?.excludeMainIds) ? body.excludeMainIds : [],
        region: body?.region ?? null,
      });
      return { success: true, ...result };
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      console.error('[NutritionAIController] Error composing suggestions:', error);
      throw new HttpException(
        error.message || 'Internal Server Error',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Admin simulator endpoint: same authoritative composer as production, with
   * an arbitrary simulated profile. Protected by NUTRITION_ADMIN_API_KEY when
   * that variable is configured.
   */
  @Public()
  @Post('engine/simulate')
  async simulateEngine(@Body() body: any, @Headers('x-admin-key') adminKey?: string) {
    try {
      this.assertAdminEngineKey(adminKey);
      const mealPeriod: MealPeriod = normalizeMealPeriod(body?.mealPeriod || 'lunch');
      const rawTarget = body?.target || {};
      if (!(Number(rawTarget.calories) > 0) || !(Number(rawTarget.protein) > 0)) {
        throw new HttpException(
          'target.calories and target.protein must be positive numbers',
          HttpStatus.BAD_REQUEST,
        );
      }
      const profileInput = body?.profile || {};
      const result = await composeMealsFromDatabase(this.prisma, {
        mealPeriod,
        target: {
          calories: Number(rawTarget.calories),
          protein: Number(rawTarget.protein),
          carbs:
            rawTarget.carbs === undefined || rawTarget.carbs === null
              ? null
              : Number(rawTarget.carbs),
          fat:
            rawTarget.fat === undefined || rawTarget.fat === null
              ? null
              : Number(rawTarget.fat),
          fiber:
            rawTarget.fiber === undefined || rawTarget.fiber === null
              ? null
              : Number(rawTarget.fiber),
        },
        region: body?.region ?? null,
        mealBudgetEtb: body?.mealBudgetEtb ?? body?.mealBudget ?? null,
        tier: body?.tier ?? profileInput?.dailyBudgetTier ?? null,
        profile: {
          allergies: Array.isArray(profileInput.allergies) ? profileInput.allergies : [],
          restrictions: Array.isArray(profileInput.restrictions) ? profileInput.restrictions : [],
          disliked_foods: Array.isArray(profileInput.disliked_foods)
            ? profileInput.disliked_foods
            : [],
          prep_limitations: Array.isArray(profileInput.prep_limitations)
            ? profileInput.prep_limitations
            : [],
          dislikedFoodIds: Array.isArray(profileInput.dislikedFoodIds)
            ? profileInput.dislikedFoodIds
            : [],
          avoidFoodIds: Array.isArray(profileInput.avoidFoodIds) ? profileInput.avoidFoodIds : [],
          preferredFoodIds: Array.isArray(profileInput.preferredFoodIds)
            ? profileInput.preferredFoodIds
            : [],
          likedFoodIds: Array.isArray(profileInput.likedFoodIds) ? profileInput.likedFoodIds : [],
          dailyBudgetTier: profileInput.dailyBudgetTier ?? null,
        },
        date: body?.date ?? null,
        maxSuggestions: body?.maxSuggestions ?? 3,
        maxAddons: body?.maxAddons ?? 2,
        optimizePortions: body?.optimizePortions !== false,
        excludeMainIds: Array.isArray(body?.excludeMainIds) ? body.excludeMainIds : [],
      });
      return { success: true, ...result };
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      console.error('[NutritionAIController] Error simulating engine:', error);
      throw new HttpException(
        error.message || 'Internal Server Error',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /** Admin swap alternatives: same authoritative engine, protected by admin key. */
  @Public()
  @Get('engine/swap-options')
  async adminSwapOptions(@Query() query: any, @Headers('x-admin-key') adminKey?: string) {
    try {
      this.assertAdminEngineKey(adminKey);
      return await this.swapService.getSwapAlternatives(query, undefined);
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(
        error.message || 'Internal Server Error',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /** Admin swap: persists through the same authoritative engine, protected by admin key. */
  @Public()
  @Put('engine/swap')
  async adminSwap(
    @Body() body: any,
    @Headers('x-admin-key') adminKey?: string,
  ) {
    try {
      this.assertAdminEngineKey(adminKey);
      return await this.swapService.swapMeal(body, undefined);
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(
        error.message || 'Internal Server Error',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /** Admin assignment endpoint: regenerate a user's plan with the same backend engine. */
  @Public()
  @Post('engine/generate-plan')
  async adminGeneratePlan(
    @Body() body: any,
    @Headers('x-admin-key') adminKey?: string,
  ) {
    try {
      this.assertAdminEngineKey(adminKey);
      const userId = body?.userId;
      if (!userId) {
        throw new HttpException('userId is required', HttpStatus.BAD_REQUEST);
      }
      await NutritionAIService.generateWeeklyPlan(this.prisma, String(userId), {
        regenerate: true,
        seed: body?.seed,
        startDate: body?.startDate ?? body?.date ?? null,
      });
      return {
        success: true,
        message: 'Plan generated with the authoritative nutrition engine.',
      };
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      console.error('[NutritionAIController] Error in admin generate plan:', error);
      throw new HttpException(
        error.message || 'Internal Server Error',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Fetches detailed information for a specific food, including recipe data if applicable.
   */
  @Roles(...MEMBER_ROLES)
  @Get('foods/:id')
  async getFoodDetails(@Param('id') foodId: string) {
    try {
      if (!foodId) {
        throw new HttpException('Food ID is required', HttpStatus.BAD_REQUEST);
      }

      // Fetch basic food details
      const foods = await this.prisma.$queryRaw<any[]>`
        SELECT f.*, c.name as category_name
        FROM foods f
        LEFT JOIN food_categories c ON f.category_id = c.category_id
        WHERE f.food_id = ${foodId}::uuid
      `;

      if (!foods || foods.length === 0) {
        throw new HttpException('Food not found', HttpStatus.NOT_FOUND);
      }
      
      const food = foods[0];

      // Fetch macronutrients, micronutrients & quality metrics
      const macros = await this.prisma.$queryRaw<any[]>`SELECT * FROM food_macronutrients WHERE food_id = ${foodId}::uuid`;
      food.macronutrients = macros.length > 0 ? macros[0] : null;
      const micros = await this.prisma.$queryRaw<any[]>`SELECT * FROM food_micronutrients WHERE food_id = ${foodId}::uuid`.catch(() => []);
      food.micronutrients = micros.length > 0 ? micros[0] : null;
      const quality = await this.prisma.$queryRaw<any[]>`SELECT * FROM food_quality_metrics WHERE food_id = ${foodId}::uuid`.catch(() => []);
      food.quality = quality.length > 0 ? quality[0] : null;

      // Named nutrient sources (USDA / Ethiopian Food Composition Table / user data)
      food.nutrient_sources = await this.prisma.$queryRaw<any[]>`
        SELECT nutrient_group, source_name, source_ref, source_date
        FROM food_nutrient_sources
        WHERE food_id = ${foodId}::uuid
      `.catch(() => []);

      // Allergens and tags (with verification state)
      food.allergens = await this.prisma.$queryRaw<any[]>`
        SELECT a.name
        FROM food_allergens fa
        JOIN allergens a ON fa.allergen_id = a.allergen_id
        WHERE fa.food_id = ${foodId}::uuid
        ORDER BY a.name
      `.catch(() => []);
      food.tags = await this.prisma.$queryRaw<any[]>`
        SELECT t.name, ftm.is_verified, ftm.verified_source, ftm.verified_at
        FROM food_tag_map ftm
        JOIN food_tags t ON ftm.tag_id = t.tag_id
        WHERE ftm.food_id = ${foodId}::uuid
        ORDER BY t.name
      `.catch(() => []);

      // Fetch portions
      const portions = await this.prisma.$queryRaw<any[]>`SELECT * FROM food_portions WHERE food_id = ${foodId}::uuid ORDER BY is_default DESC, portion_name`;
      food.portions = portions;

      // If it's a recipe, fetch recipe data
      if (food.is_recipe) {
        const recipes = await this.prisma.$queryRaw<any[]>`SELECT * FROM recipes WHERE food_id = ${foodId}::uuid`;
        if (recipes.length > 0) {
          food.recipe = recipes[0];

          // Fetch ingredients with bilingual names
          const ingredients = await this.prisma.$queryRaw<any[]>`
            SELECT ri.*, f2.name as ingredient_name, f2.name_am as ingredient_name_am
            FROM recipe_ingredients ri
            JOIN foods f2 ON ri.food_id = f2.food_id
            WHERE ri.recipe_id = ${food.recipe.recipe_id}::uuid
            ORDER BY ri.quantity DESC
          `;
          food.recipe.ingredients = ingredients;

          // Fetch steps
          const steps = await this.prisma.$queryRaw<any[]>`
            SELECT * FROM recipe_steps
            WHERE recipe_id = ${food.recipe.recipe_id}::uuid
            ORDER BY step_number ASC
          `;
          food.recipe.steps = steps;
        }
      }

      // Fetch food pairings/interactions with bilingual names
      const interactions = await this.prisma.$queryRaw<any[]>`
        SELECT fi.*, f2.name as related_food_name, f2.name_am as related_food_name_am, f2.image_url as related_food_image
        FROM food_interactions fi
        JOIN foods f2 ON fi.related_food_id = f2.food_id
        WHERE fi.food_id = ${foodId}::uuid AND fi.rule_type = 'pairs_with'
      `;
      food.pairings = interactions;

      return {
        success: true,
        food
      };
    } catch (error: any) {
      console.error('[NutritionAIController] Error fetching food details:', error);
      throw new HttpException(error.message || 'Internal Server Error', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  /**
   * Submits user feedback (like/dislike/neutral) for a specific food.
   */
  @Roles(...MEMBER_ROLES)
  @Post('feedback')
  async submitFeedback(
    @Body() body: { userId?: string; phone?: string; contact?: string; foodId: string; action: 'like' | 'dislike' | 'neutral' },
    @Req() req: any,
  ) {
    try {
      let finalUserId =
        body.userId ||
        (req?.user?.role === 'member' && req?.user?.id ? req.user.id : undefined);

      const contactStr = body.contact || body.phone;
      if (!finalUserId && contactStr) {
        const user = await this.resolveUserByContact(contactStr);
        if (user) finalUserId = user.user_id;
      }
      this.assertMemberUserMatch(req, finalUserId);

      if (!finalUserId) {
        throw new HttpException('Authenticated member user or valid contact is required', HttpStatus.BAD_REQUEST);
      }

      if (!body.foodId || !body.action) {
        throw new HttpException('Missing required fields: foodId, action', HttpStatus.BAD_REQUEST);
      }
      const normalizedAction = ['like', 'dislike', 'neutral'].includes(String(body.action).toLowerCase())
        ? (String(body.action).toLowerCase() as 'like' | 'dislike' | 'neutral')
        : 'like';

      const result = await NutritionAIService.submitFeedback(this.prisma, finalUserId, body.foodId, normalizedAction);

      return {
        success: true,
        message: `Feedback '${normalizedAction}' recorded successfully.`,
        ...result,
      };
    } catch (error: any) {
      console.error('[NutritionAIController] Error submitting feedback:', error);
      throw new HttpException(error.message || 'Internal Server Error', error.status || HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Public()
  @Get('sickness-options')
  getSicknessOptions() {
    return this.swapService.getSicknessOptions();
  }

  @Roles(...MEMBER_ROLES)
  @Get('swap-alternatives')
  getSwapAlternatives(@Query() query: any, @Req() req: any) {
    return this.swapService.getSwapAlternatives(query, req.user);
  }

  @Roles(...MEMBER_ROLES)
  @Put('plan/swap')
  swapMealPut(@Body() body: any, @Req() req: any) {
    return this.swapService.swapMeal(body, req.user);
  }

  @Roles(...MEMBER_ROLES)
  @Put('plan/eaten')
  updatePlanEatenPut(@Body() body: any, @Req() req: any) {
    return this.swapService.handleEatenUpdate(body, req.user);
  }

  @Roles(...MEMBER_ROLES)
  @Post('plan/eaten')
  updatePlanEatenPost(@Body() body: any, @Req() req: any) {
    return this.swapService.handleEatenUpdate(body, req.user);
  }

  @Roles(...MEMBER_ROLES)
  @Post('eaten')
  updateEatenLegacyPost(@Body() body: any, @Req() req: any) {
    return this.swapService.handleEatenUpdate(body, req.user);
  }
}

@Controller('api/algorithm')
export class AlgorithmSwapController {
  constructor(private readonly swapService: NutritionSwapService) {}

  @Roles(...MEMBER_ROLES)
  @Put('swap')
  swapPut(@Body() body: any, @Req() req: any) {
    return this.swapService.swapMeal(body, req.user);
  }

  @Roles(...MEMBER_ROLES)
  @Post('swap')
  swapPost(@Body() body: any, @Req() req: any) {
    return this.swapService.swapMeal(body, req.user);
  }

  @Roles(...MEMBER_ROLES)
  @Get('swap-options')
  getSwapOptions(@Query() query: any, @Req() req: any) {
    return this.swapService.getSwapAlternatives(query, req.user);
  }
}
