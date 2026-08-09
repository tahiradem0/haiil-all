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
const exercise_db_service_1 = require("./exercise-db.service");
const DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
let WorkoutAiService = WorkoutAiService_1 = class WorkoutAiService {
    prisma;
    llmCoach;
    exerciseDb;
    logger = new common_1.Logger(WorkoutAiService_1.name);
    constructor(prisma, llmCoach, exerciseDb) {
        this.prisma = prisma;
        this.llmCoach = llmCoach;
        this.exerciseDb = exerciseDb;
    }
    getTodayMuscleGroups(customSplit) {
        const dayName = DAYS_OF_WEEK[new Date().getDay()];
        if (!customSplit || typeof customSplit !== 'object') {
            return ['Chest', 'Back', 'Shoulders', 'Legs'];
        }
        const todayParts = customSplit[dayName];
        if (!todayParts || (Array.isArray(todayParts) && (todayParts.length === 0 || todayParts.includes('Rest')))) {
            return ['Cardio', 'Abs'];
        }
        if (typeof todayParts === 'string') {
            return todayParts.toLowerCase() === 'rest' ? ['Cardio', 'Abs'] : [todayParts];
        }
        return todayParts;
    }
    async getWorkoutHistory(userId, limit = 5) {
        try {
            const history = await this.prisma.WorkoutPlan.findMany({
                where: { user_id: userId },
                orderBy: { date: 'desc' },
                take: limit,
                include: {
                    exercises: true,
                },
            });
            return history;
        }
        catch (err) {
            this.logger.warn('Failed to fetch workout history', err);
            return [];
        }
    }
    async generateWorkout(contact) {
        const appUser = await this.prisma.app_users.findFirst({
            where: { OR: [{ phone: contact }, { email: contact }] },
        });
        if (!appUser)
            throw new common_1.NotFoundException('User not found');
        const userProfile = await this.prisma.user_profiles.findFirst({
            where: { user_id: appUser.user_id },
        });
        if (!userProfile)
            throw new common_1.NotFoundException('User profile not found. Please complete your profile first.');
        const todayMuscleGroups = this.getTodayMuscleGroups(userProfile.custom_split);
        const dayOfWeek = DAYS_OF_WEEK[new Date().getDay()];
        let gymCapacity;
        const gymMember = await this.prisma.gymMember.findFirst({ where: { email: appUser.email } });
        if (gymMember) {
            gymCapacity = await this.prisma.gymMember.count({
                where: { gymId: gymMember.gymId, isCheckedIn: true },
            });
        }
        const workoutHistory = await this.getWorkoutHistory(appUser.user_id);
        await this.exerciseDb.prefetchForMuscleGroups(todayMuscleGroups);
        this.logger.log(`Generating workout for ${contact}: ${dayOfWeek} — ${todayMuscleGroups.join(', ')}`);
        const generatedData = await this.llmCoach.generateWorkout({
            userProfile,
            todayMuscleGroups,
            dayOfWeek,
            gymCapacity,
            workoutHistory,
        });
        const exercisesWithGifs = await Promise.all((generatedData.exercises || []).map(async (ex) => {
            const resolved = await this.exerciseDb.resolveExercise(ex.name, ex.muscleGroup);
            const gifUrl = resolved?.gifUrl || '';
            const alternatives = await Promise.all((ex.alternatives || []).map(async (alt) => {
                const altResolved = await this.exerciseDb.resolveExercise(alt.name, ex.muscleGroup);
                return {
                    name: alt.name,
                    equipment: alt.equipment,
                    gifUrl: altResolved?.gifUrl || '',
                };
            }));
            return { ...ex, gifUrl, alternatives };
        }));
        const savedWorkout = await this.prisma.WorkoutPlan.create({
            data: {
                user_id: appUser.user_id,
                name: generatedData.name,
                duration: generatedData.duration || 45,
                exerciseCount: exercisesWithGifs.length,
                calories: generatedData.calories || 350,
                difficulty: generatedData.difficulty || 'Intermediate',
                muscleGroups: generatedData.muscleGroups || todayMuscleGroups,
                exercises: {
                    create: exercisesWithGifs.map((ex) => ({
                        name: ex.name,
                        sets: ex.sets,
                        reps: String(ex.reps),
                        weight: String(ex.weight),
                        restSeconds: ex.restSeconds || 90,
                        muscleGroup: ex.muscleGroup,
                        description: ex.description || '',
                        equipment: ex.equipment || 'Bodyweight',
                        emoji: ex.emoji || '💪',
                        gifUrl: ex.gifUrl,
                        alternatives: {
                            create: (ex.alternatives || []).map((alt) => ({
                                name: alt.name,
                                equipment: alt.equipment,
                                gifUrl: alt.gifUrl,
                            })),
                        },
                    })),
                },
            },
            include: {
                exercises: { include: { alternatives: true } },
            },
        });
        this.logger.log(`Workout "${savedWorkout.name}" saved with ${exercisesWithGifs.length} exercises`);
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
                date: { gte: todayStart },
            },
            orderBy: { date: 'desc' },
            include: {
                exercises: { include: { alternatives: true } },
            },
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
    __metadata("design:paramtypes", [typeof (_a = typeof prisma_service_1.PrismaService !== "undefined" && prisma_service_1.PrismaService) === "function" ? _a : Object, llm_coach_service_1.LlmCoachService,
        exercise_db_service_1.ExerciseDbService])
], WorkoutAiService);
//# sourceMappingURL=workout-ai.service.js.map