"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.NutritionAIController = void 0;
const common_1 = require("@nestjs/common");
const nutrition_ai_service_1 = require("./nutrition-ai.service");
const prisma_service_1 = require("../../prisma.service");
let NutritionAIController = class NutritionAIController {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async generateWeeklyPlan(body) {
        try {
            let finalUserId = body.userId;
            if (!finalUserId && body.phone) {
                const user = await this.prisma.app_users.findFirst({
                    where: { OR: [{ phone: body.phone }, { email: body.phone }] }
                });
                if (user)
                    finalUserId = user.user_id;
            }
            if (!finalUserId) {
                throw new common_1.HttpException('User ID or Phone is required', common_1.HttpStatus.BAD_REQUEST);
            }
            await nutrition_ai_service_1.NutritionAIService.generateWeeklyPlan(this.prisma, finalUserId);
            return {
                success: true,
                message: '7-day meal plan generated successfully.'
            };
        }
        catch (error) {
            console.error('[NutritionAIController] Error generating plan:', error);
            throw new common_1.HttpException(error.message || 'Internal Server Error', common_1.HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }
    async getMealPlan(userId, phone, dateString) {
        try {
            let finalUserId = userId;
            if (!finalUserId && phone) {
                const user = await this.prisma.app_users.findFirst({
                    where: { OR: [{ phone }, { email: phone }] }
                });
                if (user)
                    finalUserId = user.user_id;
            }
            if (!finalUserId) {
                const firstUser = await this.prisma.app_users.findFirst();
                if (firstUser)
                    finalUserId = firstUser.user_id;
                else
                    throw new common_1.HttpException('No users found', common_1.HttpStatus.BAD_REQUEST);
            }
            let targetDate = new Date();
            if (dateString) {
                targetDate = new Date(dateString);
            }
            targetDate.setUTCHours(0, 0, 0, 0);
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
        }
        catch (error) {
            console.error('[NutritionAIController] Error fetching plan:', error);
            throw new common_1.HttpException(error.message || 'Internal Server Error', common_1.HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }
    async getFoodDetails(foodId) {
        try {
            if (!foodId) {
                throw new common_1.HttpException('Food ID is required', common_1.HttpStatus.BAD_REQUEST);
            }
            const foods = await this.prisma.$queryRaw `
        SELECT f.*, c.name as category_name
        FROM foods f
        LEFT JOIN food_categories c ON f.category_id = c.category_id
        WHERE f.food_id = ${foodId}::uuid
      `;
            if (!foods || foods.length === 0) {
                throw new common_1.HttpException('Food not found', common_1.HttpStatus.NOT_FOUND);
            }
            const food = foods[0];
            const macros = await this.prisma.$queryRaw `SELECT * FROM food_macronutrients WHERE food_id = ${foodId}::uuid`;
            food.macronutrients = macros.length > 0 ? macros[0] : null;
            const portions = await this.prisma.$queryRaw `SELECT * FROM food_portions WHERE food_id = ${foodId}::uuid`;
            food.portions = portions;
            if (food.is_recipe) {
                const recipes = await this.prisma.$queryRaw `SELECT * FROM recipes WHERE food_id = ${foodId}::uuid`;
                if (recipes.length > 0) {
                    food.recipe = recipes[0];
                    const ingredients = await this.prisma.$queryRaw `
            SELECT ri.*, f2.name as ingredient_name
            FROM recipe_ingredients ri
            JOIN foods f2 ON ri.food_id = f2.food_id
            WHERE ri.recipe_id = ${food.recipe.recipe_id}::uuid
            ORDER BY ri.quantity DESC
          `;
                    food.recipe.ingredients = ingredients;
                    const steps = await this.prisma.$queryRaw `
            SELECT * FROM recipe_steps
            WHERE recipe_id = ${food.recipe.recipe_id}::uuid
            ORDER BY step_number ASC
          `;
                    food.recipe.steps = steps;
                }
            }
            const interactions = await this.prisma.$queryRaw `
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
        }
        catch (error) {
            console.error('[NutritionAIController] Error fetching food details:', error);
            throw new common_1.HttpException(error.message || 'Internal Server Error', common_1.HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }
    async submitFeedback(body) {
        try {
            let finalUserId = body.userId;
            if (!finalUserId && body.phone) {
                const user = await this.prisma.app_users.findFirst({ where: { phone: body.phone } });
                if (user)
                    finalUserId = user.user_id;
            }
            if (!finalUserId) {
                const firstUser = await this.prisma.app_users.findFirst();
                if (firstUser)
                    finalUserId = firstUser.user_id;
                else
                    throw new common_1.HttpException('No users found', common_1.HttpStatus.BAD_REQUEST);
            }
            if (!body.foodId || !body.action) {
                throw new common_1.HttpException('Missing required fields: foodId, action', common_1.HttpStatus.BAD_REQUEST);
            }
            await nutrition_ai_service_1.NutritionAIService.submitFeedback(this.prisma, finalUserId, body.foodId, body.action);
            return {
                success: true,
                message: `Feedback '${body.action}' recorded successfully.`
            };
        }
        catch (error) {
            console.error('[NutritionAIController] Error submitting feedback:', error);
            throw new common_1.HttpException(error.message || 'Internal Server Error', common_1.HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }
};
exports.NutritionAIController = NutritionAIController;
__decorate([
    (0, common_1.Post)('generate'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], NutritionAIController.prototype, "generateWeeklyPlan", null);
__decorate([
    (0, common_1.Get)('plan'),
    __param(0, (0, common_1.Query)('userId')),
    __param(1, (0, common_1.Query)('phone')),
    __param(2, (0, common_1.Query)('date')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", Promise)
], NutritionAIController.prototype, "getMealPlan", null);
__decorate([
    (0, common_1.Get)('foods/:id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], NutritionAIController.prototype, "getFoodDetails", null);
__decorate([
    (0, common_1.Post)('feedback'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], NutritionAIController.prototype, "submitFeedback", null);
exports.NutritionAIController = NutritionAIController = __decorate([
    (0, common_1.Controller)('nutrition'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], NutritionAIController);
//# sourceMappingURL=nutrition-ai.controller.js.map