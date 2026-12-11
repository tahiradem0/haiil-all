import { Controller, Post, Put, Get, Query, Body, HttpException, HttpStatus, Param, Req, ForbiddenException, Logger } from '@nestjs/common';
import { NutritionAIService } from './nutrition-ai.service';
import { NutritionSwapService } from './nutrition-swap.service';
import { PrismaService } from '../../prisma.service';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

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
    if (req?.user?.role !== 'member') return;
    if (resolvedUserId && req.user?.id && resolvedUserId !== req.user.id) {
      throw new ForbiddenException('You can only access your own nutrition plan.');
    }
  }

  /**
   * Triggers the generation of a 7-day meal plan for a specific user.
   */
  @Roles(...MEMBER_ROLES)
  @Post('generate')
  async generateWeeklyPlan(
    @Body() body: { userId?: string; phone?: string; contact?: string; regenerate?: boolean | string },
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
      await NutritionAIService.generateWeeklyPlan(this.prisma, finalUserId, { regenerate });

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
        include: { items: true },
        orderBy: { date: 'asc' },
      });

      if (!plan) {
        await NutritionAIService.generateWeeklyPlan(this.prisma, finalUserId).catch(() => {});
        plan = await this.prisma.mealPlan.findFirst({
          where: {
            userId: finalUserId,
            date: { gte: startOfDay, lt: endOfDay },
          },
          include: { items: true },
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
                      COALESCE((to_jsonb(f)->>'price_per_portion_etb')::float, 65) AS price_per_portion_etb,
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
        return {
          ...it,
          foodName: meta?.name && !hasInjeraEn && !hasDaboEn && /Updated/i.test(String(it.foodName || ''))
            ? meta.name
            : it.foodName,
          foodNameAm: resolvedAm,
          portionNameAm: resolvedPortionAm,
          priceEtb: Number(it.priceEtb) > 0 ? Number(it.priceEtb) : Number(meta?.price_per_portion_etb || 0),
          imageUrl: it.imageUrl || meta?.image_url || null,
          spiceLevel: meta?.spice_level || 'mild',
          liked: fbAction === 'like' ? true : fbAction === 'dislike' ? false : null,
        };
      });

      const prof = profRows?.[0] || {};
      return {
        success: true,
        plan: {
          ...plan,
          items: hydratedItems,
        },
        preferences: {
          dailyBudget: prof.daily_budget || 'medium',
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

      // Fetch portions
      const portions = await this.prisma.$queryRaw<any[]>`SELECT * FROM food_portions WHERE food_id = ${foodId}::uuid`;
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
