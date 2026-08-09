"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorkoutAiModule = void 0;
const common_1 = require("@nestjs/common");
const workout_ai_controller_1 = require("./workout-ai.controller");
const workout_ai_service_1 = require("./workout-ai.service");
const llm_coach_service_1 = require("./llm-coach.service");
const exercise_db_service_1 = require("./exercise-db.service");
const prisma_service_1 = require("../../prisma.service");
let WorkoutAiModule = class WorkoutAiModule {
};
exports.WorkoutAiModule = WorkoutAiModule;
exports.WorkoutAiModule = WorkoutAiModule = __decorate([
    (0, common_1.Module)({
        controllers: [workout_ai_controller_1.WorkoutAiController],
        providers: [workout_ai_service_1.WorkoutAiService, llm_coach_service_1.LlmCoachService, exercise_db_service_1.ExerciseDbService, prisma_service_1.PrismaService],
    })
], WorkoutAiModule);
//# sourceMappingURL=workout-ai.module.js.map