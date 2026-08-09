import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LlmCoachService } from './llm-coach.service';

@Injectable()
export class WorkoutAiService {
  private readonly logger = new Logger(WorkoutAiService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly llmCoach: LlmCoachService,
  ) {}

  /**
   * Generates a new workout plan using AI and saves it to the database.
   */
  async generateWorkout(contact: string) {
    // 1. Fetch User Profile
    const appUser = await this.prisma.app_users.findFirst({
      where: { OR: [{ phone: contact }, { email: contact }] },
    });

    if (!appUser) {
      throw new NotFoundException('User not found');
    }

    const userProfile = await this.prisma.user_profiles.findFirst({
      where: { user_id: appUser.user_id }
    });

    if (!userProfile) {
      throw new NotFoundException('User profile not found');
    }

    // Optional: Get gym capacity context
    let gymCapacity = undefined;
    const gymMember = await this.prisma.gymMember.findFirst({
      where: { email: appUser.email }
    });
    if (gymMember) {
      gymCapacity = await this.prisma.gymMember.count({
        where: { gymId: gymMember.gymId, isCheckedIn: true }
      });
    }

    // 2. Generate with Gemini
    const generatedData = await this.llmCoach.generateWorkout(userProfile, gymCapacity);

    // 3. Save to Database
    const savedWorkout = await (this.prisma as any).WorkoutPlan.create({
      data: {
        user_id: appUser.user_id,
        name: generatedData.name,
        duration: generatedData.duration,
        calories: generatedData.calories,
        difficulty: generatedData.difficulty,
        muscleGroups: generatedData.muscleGroups,
        exercises: {
          create: generatedData.exercises.map((ex: any) => ({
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
              create: (ex.alternatives || []).map((alt: any) => ({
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

    const workout = await (this.prisma as any).WorkoutPlan.findFirst({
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
      throw new NotFoundException('No workout found for today. Generate one first!');
    }

    return workout;
  }
}
