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

    // 5.5 Fetch available exercises from admin database
    let availableExercises = [];
    try {
      availableExercises = await this.prisma.$queryRaw`
        SELECT e.name, e.primary_muscles, e.equipment_required, c.icon
        FROM exercises e
        LEFT JOIN exercise_categories c ON e.category_id = c.category_id
      `;
    } catch (e) {
      this.logger.warn('Failed to fetch exercises table, using empty list', e);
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
    });

    // 7. Resolve real GIF URLs from ExerciseDB for each exercise + alternatives
    const exercisesWithGifs = await Promise.all(
      (generatedData.exercises || []).map(async (ex: any) => {
        // Resolve primary exercise GIF
        const resolved = await this.exerciseDb.resolveExercise(ex.name, ex.muscleGroup);
        const gifUrl = resolved?.gifUrl || '';

        // Resolve alternative exercise GIFs
        const alternatives = await Promise.all(
          (ex.alternatives || []).map(async (alt: any) => {
            const altResolved = await this.exerciseDb.resolveExercise(alt.name, ex.muscleGroup);
            return {
              name: alt.name,
              equipment: alt.equipment,
              gifUrl: altResolved?.gifUrl || '',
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

    return workout;
  }
}
