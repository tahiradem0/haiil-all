import { Controller, Post, Get, Query, Body, HttpException, HttpStatus, Param } from '@nestjs/common';
import { NutritionAIService } from './nutrition-ai.service';
import { PrismaService } from '../../prisma.service';

@Controller('nutrition')
export class NutritionAIController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Triggers the generation of a 7-day meal plan for a specific user.
   */
  @Post('generate')
  async generateWeeklyPlan(@Body() body: { userId?: string, phone?: string }) {
    try {
      let finalUserId = body.userId;
      if (!finalUserId && body.phone) {
        const user = await this.prisma.app_users.findFirst({ 
          where: { OR: [{ phone: body.phone }, { email: body.phone }] } 
        });
        if (user) finalUserId = user.user_id;
      }
      
      if (!finalUserId) {
        throw new HttpException('User ID or Phone is required', HttpStatus.BAD_REQUEST);
      }
      
      await NutritionAIService.generateWeeklyPlan(this.prisma, finalUserId);
      
      return {
        success: true,
        message: '7-day meal plan generated successfully.'
      };
    } catch (error: any) {
      console.error('[NutritionAIController] Error generating plan:', error);
      throw new HttpException(error.message || 'Internal Server Error', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  /**
   * Fetches the user's meal plan for a specific date (or today).
   */
  @Get('plan')
  async getMealPlan(@Query('userId') userId?: string, @Query('phone') phone?: string, @Query('date') dateString?: string) {
    try {
      let finalUserId = userId;
      if (!finalUserId && phone) {
        const user = await this.prisma.app_users.findFirst({ 
          where: { OR: [{ phone }, { email: phone }] } 
        });
        if (user) finalUserId = user.user_id;
      }

      if (!finalUserId) {
        // Fallback for demonstration
        const firstUser = await this.prisma.app_users.findFirst();
        if (firstUser) finalUserId = firstUser.user_id;
        else throw new HttpException('No users found', HttpStatus.BAD_REQUEST);
      }

      // Default to today if no date provided
      let targetDate = new Date();
      if (dateString) {
        targetDate = new Date(dateString);
      }
      
      // Normalize to midnight UTC for querying the exact date
      targetDate.setUTCHours(0, 0, 0, 0);

      // We might want to find the closest generated plan if exactly midnight doesn't match perfectly,
      // but let's query the specific date first.
      
      const startOfDay = new Date(targetDate);
      const endOfDay = new Date(targetDate);
      endOfDay.setDate(endOfDay.getDate() + 1);

      const plan = await this.prisma.mealPlan.findFirst({
        where: {
          userId: finalUserId,
          date: {
            gte: startOfDay,
            lt: endOfDay
          }
        },
        include: { items: true },
        orderBy: { date: 'asc' }
      });

      if (!plan) {
        return {
          success: true,
          plan: null,
          message: 'No meal plan found for this date.'
        };
      }

      return {
        success: true,
        plan
      };

    } catch (error: any) {
      console.error('[NutritionAIController] Error fetching plan:', error);
      throw new HttpException(error.message || 'Internal Server Error', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  /**
   * Fetches detailed information for a specific food, including recipe data if applicable.
   */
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

      // Fetch macronutrients
      const macros = await this.prisma.$queryRaw<any[]>`SELECT * FROM food_macronutrients WHERE food_id = ${foodId}::uuid`;
      food.macronutrients = macros.length > 0 ? macros[0] : null;

      // Fetch portions
      const portions = await this.prisma.$queryRaw<any[]>`SELECT * FROM food_portions WHERE food_id = ${foodId}::uuid`;
      food.portions = portions;

      // If it's a recipe, fetch recipe data
      if (food.is_recipe) {
        const recipes = await this.prisma.$queryRaw<any[]>`SELECT * FROM recipes WHERE food_id = ${foodId}::uuid`;
        if (recipes.length > 0) {
          food.recipe = recipes[0];

          // Fetch ingredients
          const ingredients = await this.prisma.$queryRaw<any[]>`
            SELECT ri.*, f2.name as ingredient_name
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

      // Fetch food pairings/interactions
      const interactions = await this.prisma.$queryRaw<any[]>`
        SELECT fi.*, f2.name as related_food_name, f2.image_url as related_food_image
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
   * Submits user feedback (like/dislike) for a specific food.
   */
  @Post('feedback')
  async submitFeedback(@Body() body: { userId?: string, phone?: string, foodId: string, action: 'like' | 'dislike' }) {
    try {
      let finalUserId = body.userId;
      
      if (!finalUserId && body.phone) {
        const user = await this.prisma.app_users.findFirst({ where: { phone: body.phone } });
        if (user) finalUserId = user.user_id;
      }
      
      if (!finalUserId) {
        const firstUser = await this.prisma.app_users.findFirst();
        if (firstUser) finalUserId = firstUser.user_id;
        else throw new HttpException('No users found', HttpStatus.BAD_REQUEST);
      }

      if (!body.foodId || !body.action) {
        throw new HttpException('Missing required fields: foodId, action', HttpStatus.BAD_REQUEST);
      }
      
      await NutritionAIService.submitFeedback(this.prisma, finalUserId, body.foodId, body.action);
      
      return {
        success: true,
        message: `Feedback '${body.action}' recorded successfully.`
      };
    } catch (error: any) {
      console.error('[NutritionAIController] Error submitting feedback:', error);
      throw new HttpException(error.message || 'Internal Server Error', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
