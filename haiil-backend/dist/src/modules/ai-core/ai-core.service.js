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
Object.defineProperty(exports, "__esModule", { value: true });
exports.AiCoreService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma.service");
const workout_generator_1 = require("./engines/workout-generator");
const meal_generator_1 = require("./engines/meal-generator");
let AiCoreService = class AiCoreService {
    prisma;
    workoutGenerator;
    mealGenerator;
    constructor(prisma) {
        this.prisma = prisma;
        this.workoutGenerator = new workout_generator_1.WorkoutGenerator(prisma);
        this.mealGenerator = new meal_generator_1.MealGenerator(prisma);
    }
    async getDailyPlan(userId) {
        const [workoutPlan, mealPlan] = await Promise.all([
            this.workoutGenerator.generateDailyWorkout(userId),
            this.mealGenerator.generateDailyMeals(userId),
        ]);
        return {
            userId,
            date: new Date().toISOString().split('T')[0],
            workoutPlan,
            mealPlan,
        };
    }
};
exports.AiCoreService = AiCoreService;
exports.AiCoreService = AiCoreService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AiCoreService);
//# sourceMappingURL=ai-core.service.js.map