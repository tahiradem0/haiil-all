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
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorkoutAiService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma.service");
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
            const history = await this.prisma.workoutPlan.findMany({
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
        let availableExercises = [];
        let exerciseAlternatives = [];
        let validCategories = [];
        let exerciseMedia = [];
        try {
            availableExercises = await this.prisma.$queryRaw `
        SELECT e.name, e.exercisedb_id, e.description, e.primary_muscles, e.equipment_required, c.icon, c.name as category_name
        FROM exercises e
        LEFT JOIN exercise_categories c ON e.category_id = c.category_id
      `;
            exerciseAlternatives = await this.prisma.$queryRaw `
        SELECT e1.name as exercise_name, e2.name as alternative_name, e2.equipment_required as alt_equipment
        FROM exercise_alternatives ea
        JOIN exercises e1 ON ea.exercise_id = e1.exercise_id
        JOIN exercises e2 ON ea.alternative_id = e2.exercise_id
      `;
            validCategories = await this.prisma.$queryRaw `
        SELECT name FROM exercise_categories ORDER BY sort_order
      `;
            exerciseMedia = await this.prisma.$queryRaw `
        SELECT e.name as exercise_name, m.media_url 
        FROM exercise_media m
        JOIN exercises e ON m.exercise_id = e.exercise_id
        WHERE m.media_type = 'image'
        ORDER BY m.sort_order ASC
      `;
        }
        catch (e) {
            this.logger.warn('Failed to fetch exercises table, using empty list', e);
        }
        const alternativesMap = {};
        for (const alt of exerciseAlternatives) {
            if (!alternativesMap[alt.exercise_name])
                alternativesMap[alt.exercise_name] = [];
            const equip = Array.isArray(alt.alt_equipment) ? alt.alt_equipment.join(', ') : (alt.alt_equipment || '');
            alternativesMap[alt.exercise_name].push({ name: alt.alternative_name, equipment: equip });
        }
        const exerciseDbIdMap = {};
        for (const ex of availableExercises) {
            if (ex.exercisedb_id) {
                exerciseDbIdMap[ex.name.toLowerCase()] = ex.exercisedb_id;
            }
        }
        const adminMediaMap = {};
        for (const m of exerciseMedia) {
            if (!adminMediaMap[m.exercise_name.toLowerCase()]) {
                adminMediaMap[m.exercise_name.toLowerCase()] = m.media_url;
            }
        }
        this.logger.log(`Generating workout for ${contact}: ${dayOfWeek} — ${todayMuscleGroups.join(', ')}`);
        const generatedData = await this.llmCoach.generateWorkout({
            userProfile,
            todayMuscleGroups,
            dayOfWeek,
            gymCapacity,
            workoutHistory,
            availableExercises: Array.isArray(availableExercises) ? availableExercises : [],
            alternativesMap,
            validCategories: validCategories.map((c) => c.name),
        });
        const exercisesWithGifs = await Promise.all((generatedData.exercises || []).map(async (ex) => {
            let gifUrl = '';
            const adminMedia = adminMediaMap[ex.name.toLowerCase()];
            if (adminMedia) {
                gifUrl = adminMedia;
            }
            else {
                const adminId = exerciseDbIdMap[ex.name.toLowerCase()];
                if (adminId) {
                    gifUrl = `https://v2.exercisedb.io/image/${adminId}`;
                }
                else {
                    const resolved = await this.exerciseDb.resolveExercise(ex.name, ex.muscleGroup);
                    gifUrl = resolved?.gifUrl || '';
                }
            }
            const alternatives = await Promise.all((ex.alternatives || []).map(async (alt) => {
                let altGifUrl = '';
                const altAdminMedia = adminMediaMap[alt.name.toLowerCase()];
                if (altAdminMedia) {
                    altGifUrl = altAdminMedia;
                }
                else {
                    const altAdminId = exerciseDbIdMap[alt.name.toLowerCase()];
                    if (altAdminId) {
                        altGifUrl = `https://v2.exercisedb.io/image/${altAdminId}`;
                    }
                    else {
                        const altResolved = await this.exerciseDb.resolveExercise(alt.name, ex.muscleGroup);
                        altGifUrl = altResolved?.gifUrl || '';
                    }
                }
                return {
                    name: alt.name,
                    equipment: alt.equipment,
                    gifUrl: altGifUrl,
                };
            }));
            return { ...ex, gifUrl, alternatives };
        }));
        const savedWorkout = await this.prisma.workoutPlan.create({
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
        const workout = await this.prisma.workoutPlan.findFirst({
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
        try {
            const exerciseMedia = await this.prisma.$queryRaw `
        SELECT e.name as exercise_name, m.media_url, m.media_type
        FROM exercise_media m
        JOIN exercises e ON m.exercise_id = e.exercise_id
        ORDER BY m.sort_order ASC
      `;
            const mediaMap = {};
            for (const m of exerciseMedia) {
                if (!mediaMap[m.exercise_name.toLowerCase()]) {
                    mediaMap[m.exercise_name.toLowerCase()] = { url: m.media_url, type: m.media_type };
                }
            }
            workout.exercises = workout.exercises.map(ex => {
                const media = mediaMap[ex.name.toLowerCase()];
                if (media) {
                    ex.gifUrl = media.url;
                    ex.mediaType = media.type;
                }
                else {
                    ex.mediaType = 'image';
                }
                ex.alternatives = ex.alternatives.map(alt => {
                    const altMedia = mediaMap[alt.name.toLowerCase()];
                    if (altMedia) {
                        alt.gifUrl = altMedia.url;
                        alt.mediaType = altMedia.type;
                    }
                    else {
                        alt.mediaType = 'image';
                    }
                    return alt;
                });
                return ex;
            });
        }
        catch (e) {
            this.logger.error('Failed to map dynamic media', e);
        }
        return workout;
    }
};
exports.WorkoutAiService = WorkoutAiService;
exports.WorkoutAiService = WorkoutAiService = WorkoutAiService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        llm_coach_service_1.LlmCoachService,
        exercise_db_service_1.ExerciseDbService])
], WorkoutAiService);
//# sourceMappingURL=workout-ai.service.js.map