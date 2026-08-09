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
var WorkoutAiService_1;
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorkoutAiService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const llm_coach_service_1 = require("./llm-coach.service");
let WorkoutAiService = WorkoutAiService_1 = class WorkoutAiService {
    prisma;
    llmCoach;
    logger = new common_1.Logger(WorkoutAiService_1.name);
    constructor(prisma, llmCoach) {
        this.prisma = prisma;
        this.llmCoach = llmCoach;
    }
    async generateWorkout(contact) {
        const appUser = await this.prisma.app_users.findFirst({
            where: { OR: [{ phone: contact }, { email: contact }] },
        });
        if (!appUser) {
            throw new common_1.NotFoundException('User not found');
        }
        const userProfile = await this.prisma.user_profiles.findFirst({
            where: { user_id: appUser.user_id }
        });
        if (!userProfile) {
            throw new common_1.NotFoundException('User profile not found');
        }
        let gymCapacity = undefined;
        const gymMember = await this.prisma.gymMember.findFirst({
            where: { email: appUser.email }
        });
        if (gymMember) {
            gymCapacity = await this.prisma.gymMember.count({
                where: { gymId: gymMember.gymId, isCheckedIn: true }
            });
        }
        const generatedData = await this.llmCoach.generateWorkout(userProfile, gymCapacity);
        const savedWorkout = await this.prisma.WorkoutPlan.create({
            data: {
                user_id: appUser.user_id,
                name: generatedData.name,
                duration: generatedData.duration,
                calories: generatedData.calories,
                difficulty: generatedData.difficulty,
                muscleGroups: generatedData.muscleGroups,
                exercises: {
                    create: generatedData.exercises.map((ex) => ({
                        name: ex.name,
                        sets: ex.sets,
                        reps: ex.reps,
                        weight: ex.weight,
                        restSeconds: ex.restSeconds,
                        muscleGroup: ex.muscleGroup,
                        description: ex.description,
                        equipment: ex.equipment,
                        emoji: ex.emoji,
                        gifUrl: ex.gifUrl,
                        alternatives: {
                            create: (ex.alternatives || []).map((alt) => ({
                                name: alt.name,
                                equipment: alt.equipment,
                                gifUrl: alt.gifUrl
                            }))
                        }
                    }))
                }
            },
            include: {
                exercises: {
                    include: { alternatives: true }
                }
            }
        });
        return savedWorkout;
    }
    async getTodayWorkout(contact) {
        const appUser = await this.prisma.app_users.findFirst({
            where: { OR: [{ phone: contact }, { email: contact }] },
        });
        if (!appUser)
            throw new common_1.NotFoundException('User not found');
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const workout = await this.prisma.WorkoutPlan.findFirst({
            where: {
                user_id: appUser.user_id,
                date: { gte: todayStart }
            },
            orderBy: { date: 'desc' },
            include: {
                exercises: {
                    include: { alternatives: true }
                }
            }
        });
        if (!workout) {
            throw new common_1.NotFoundException('No workout found for today. Generate one first!');
        }
        return workout;
    }
};
exports.WorkoutAiService = WorkoutAiService;
exports.WorkoutAiService = WorkoutAiService = WorkoutAiService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [typeof (_a = typeof prisma_service_1.PrismaService !== "undefined" && prisma_service_1.PrismaService) === "function" ? _a : Object, llm_coach_service_1.LlmCoachService])
], WorkoutAiService);
//# sourceMappingURL=workout-ai.service.js.map