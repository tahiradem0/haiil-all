import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { LlmCoachService } from './llm-coach.service';
import { ExerciseDbService } from './exercise-db.service';

const DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

@Injectable()
export class WorkoutAiService {
  private readonly logger = new Logger(WorkoutAiService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly llmCoach: LlmCoachService,
    private readonly exerciseDb: ExerciseDbService,
  ) {}

  /**
   * Determines today's target muscle groups based on the user's weekly split.
   * If no split is configured, defaults to Full Body.
   */
  private getTodayMuscleGroups(customSplit: any): string[] {
    const dayName = DAYS_OF_WEEK[new Date().getDay()];

    if (!customSplit || typeof customSplit !== 'object') {
      return ['Chest', 'Back', 'Shoulders', 'Legs']; // Full body default
    }

    const todayParts = customSplit[dayName];

    if (!todayParts || (Array.isArray(todayParts) && (todayParts.length === 0 || todayParts.includes('Rest')))) {
      // Today is a rest day — generate anyway but label it as "Active Recovery" or "Light"
      return ['Cardio', 'Abs'];
    }

    if (typeof todayParts === 'string') {
      return todayParts.toLowerCase() === 'rest' ? ['Cardio', 'Abs'] : [todayParts];
    }

    return todayParts;
  }

  /**
   * Fetches the user's last N workout plans with exercises for progressive overload context.
   */
  private async getWorkoutHistory(userId: string, limit = 5): Promise<any[]> {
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
    } catch (err) {
      this.logger.warn('Failed to fetch workout history', err);
      return [];
    }
  }

  /**
   * Generates a new workout plan using AI, resolves real GIF URLs, and saves to DB.
   */
  async generateWorkout(contact: string) {
    // 1. Fetch User & Profile
    const appUser = await this.prisma.app_users.findFirst({
      where: { OR: [{ phone: contact }, { email: contact }] },
    });
    if (!appUser) throw new NotFoundException('User not found');

    const userProfile = await this.prisma.user_profiles.findFirst({
      where: { user_id: appUser.user_id },
    });
    if (!userProfile) throw new NotFoundException('User profile not found. Please complete your profile first.');

    // 2. Determine today's muscle groups from weekly split
    const todayMuscleGroups = this.getTodayMuscleGroups((userProfile as any).custom_split);
    const dayOfWeek = DAYS_OF_WEEK[new Date().getDay()];

    // 3. Get gym capacity
    let gymCapacity: number | undefined;
    const gymMember = await this.prisma.gymMember.findFirst({ where: { email: appUser.email } });
    if (gymMember) {
      gymCapacity = await this.prisma.gymMember.count({
        where: { gymId: gymMember.gymId, isCheckedIn: true },
      });
    }

    // 4. Fetch workout history for progressive overload
    const workoutHistory = await this.getWorkoutHistory(appUser.user_id);

    // 5. Pre-fetch ExerciseDB data for today's muscle groups (warms the cache)
    await this.exerciseDb.prefetchForMuscleGroups(todayMuscleGroups);

    // 5.5 Fetch available exercises + alternatives + categories + media from admin database
    let availableExercises: any[] = [];
    let exerciseAlternatives: any[] = [];
    let validCategories: any[] = [];
    let exerciseMedia: any[] = [];
    try {
      availableExercises = await this.prisma.$queryRaw`
        SELECT e.name, e.exercisedb_id, e.description, e.primary_muscles, e.equipment_required, c.icon, c.name as category_name
        FROM exercises e
        LEFT JOIN exercise_categories c ON e.category_id = c.category_id
      `;
      exerciseAlternatives = await this.prisma.$queryRaw`
        SELECT e1.name as exercise_name, e2.name as alternative_name, e2.equipment_required as alt_equipment
        FROM exercise_alternatives ea
        JOIN exercises e1 ON ea.exercise_id = e1.exercise_id
        JOIN exercises e2 ON ea.alternative_id = e2.exercise_id
      `;
      validCategories = await this.prisma.$queryRaw`
        SELECT name FROM exercise_categories ORDER BY sort_order
      `;
      exerciseMedia = await this.prisma.$queryRaw`
        SELECT e.name as exercise_name, m.media_url 
        FROM exercise_media m
        JOIN exercises e ON m.exercise_id = e.exercise_id
        WHERE m.media_type = 'image'
        ORDER BY m.sort_order ASC
      `;
    } catch (e) {
      this.logger.warn('Failed to fetch exercises table, using empty list', e);
    }

    // Build alternatives map: { "Barbell Bench Press": [{ name: "Dumbbell Bench Press", equipment: "Dumbbells" }, ...] }
    const alternativesMap: Record<string, { name: string; equipment: string }[]> = {};
    for (const alt of exerciseAlternatives) {
      if (!alternativesMap[alt.exercise_name]) alternativesMap[alt.exercise_name] = [];
      const equip = Array.isArray(alt.alt_equipment) ? alt.alt_equipment.join(', ') : (alt.alt_equipment || '');
      alternativesMap[alt.exercise_name].push({ name: alt.alternative_name, equipment: equip });
    }

    // Build exercisedb_id lookup: { "Barbell Bench Press": "0025" }
    const exerciseDbIdMap: Record<string, string> = {};
    for (const ex of (availableExercises as any[])) {
      if (ex.exercisedb_id) {
        exerciseDbIdMap[ex.name.toLowerCase()] = ex.exercisedb_id;
      }
    }

    // Build media lookup (takes the first image): { "Barbell Bench Press": "https://res.cloudinary..." }
    const adminMediaMap: Record<string, string> = {};
    for (const m of exerciseMedia) {
      if (!adminMediaMap[m.exercise_name.toLowerCase()]) {
        adminMediaMap[m.exercise_name.toLowerCase()] = m.media_url;
      }
    }

    // 6. Generate workout with Gemini AI
    this.logger.log(`Generating workout for ${contact}: ${dayOfWeek} — ${todayMuscleGroups.join(', ')}`);
    const generatedData = await this.llmCoach.generateWorkout({
      userProfile,
      todayMuscleGroups,
      dayOfWeek,
      gymCapacity,
      workoutHistory,
      availableExercises: Array.isArray(availableExercises) ? availableExercises : [],
      alternativesMap,
      validCategories: (validCategories as any[]).map((c: any) => c.name),
    });

    // 7. Resolve real GIF URLs — prefer admin media, then admin exercisedb_id, fallback to ExerciseDB API matching
    const exercisesWithGifs = await Promise.all(
      (generatedData.exercises || []).map(async (ex: any) => {
        // Primary exercise GIF
        let gifUrl = '';
        const adminMedia = adminMediaMap[ex.name.toLowerCase()];
        if (adminMedia) {
          gifUrl = adminMedia;
        } else {
          const adminId = exerciseDbIdMap[ex.name.toLowerCase()];
          if (adminId) {
            gifUrl = `https://v2.exercisedb.io/image/${adminId}`;
          } else {
            const resolved = await this.exerciseDb.resolveExercise(ex.name, ex.muscleGroup);
            gifUrl = resolved?.gifUrl || '';
          }
        }

        // Alternative exercise GIFs
        const alternatives = await Promise.all(
          (ex.alternatives || []).map(async (alt: any) => {
            let altGifUrl = '';
            const altAdminMedia = adminMediaMap[alt.name.toLowerCase()];
            if (altAdminMedia) {
              altGifUrl = altAdminMedia;
            } else {
              const altAdminId = exerciseDbIdMap[alt.name.toLowerCase()];
              if (altAdminId) {
                altGifUrl = `https://v2.exercisedb.io/image/${altAdminId}`;
              } else {
                const altResolved = await this.exerciseDb.resolveExercise(alt.name, ex.muscleGroup);
                altGifUrl = altResolved?.gifUrl || '';
              }
            }
            return {
              name: alt.name,
              equipment: alt.equipment,
              gifUrl: altGifUrl,
            };
          })
        );

        return { ...ex, gifUrl, alternatives };
      })
    );

    // 8. Save to Database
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
          create: exercisesWithGifs.map((ex: any) => ({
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
              create: (ex.alternatives || []).map((alt: any) => ({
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

  /**
   * Fetches the user's workout plan for today.
   */
  async getTodayWorkout(contact: string) {
    const appUser = await this.prisma.app_users.findFirst({
      where: { OR: [{ phone: contact }, { email: contact }] },
    });
    if (!appUser) throw new NotFoundException('User not found');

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
      throw new NotFoundException('No workout found for today. Generate one first!');
    }

    // Dynamically fetch and attach the latest admin media
    try {
      const exerciseMedia = await this.prisma.$queryRaw`
        SELECT e.name as exercise_name, m.media_url, m.media_type
        FROM exercise_media m
        JOIN exercises e ON m.exercise_id = e.exercise_id
        ORDER BY m.sort_order ASC
      `;
      
      const mediaMap: Record<string, { url: string; type: string }> = {};
      for (const m of (exerciseMedia as any[])) {
        if (!mediaMap[m.exercise_name.toLowerCase()]) {
          mediaMap[m.exercise_name.toLowerCase()] = { url: m.media_url, type: m.media_type };
        }
      }

      // Override gifUrl and attach mediaType
      workout.exercises = workout.exercises.map(ex => {
        const media = mediaMap[ex.name.toLowerCase()];
        if (media) {
          (ex as any).gifUrl = media.url;
          (ex as any).mediaType = media.type;
        } else {
          (ex as any).mediaType = 'image'; // default for RapidAPI fallback
        }

        ex.alternatives = ex.alternatives.map(alt => {
          const altMedia = mediaMap[alt.name.toLowerCase()];
          if (altMedia) {
            (alt as any).gifUrl = altMedia.url;
            (alt as any).mediaType = altMedia.type;
          } else {
            (alt as any).mediaType = 'image';
          }
          return alt;
        });
        return ex;
      });
    } catch (e) {
      this.logger.error('Failed to map dynamic media', e);
    }

    return workout;
  }
}
