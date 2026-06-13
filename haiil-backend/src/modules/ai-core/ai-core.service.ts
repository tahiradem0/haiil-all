import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { WorkoutGenerator } from './engines/workout-generator';
import { MealGenerator } from './engines/meal-generator';

@Injectable()
export class AiCoreService {
  private workoutGenerator: WorkoutGenerator;
  private mealGenerator: MealGenerator;

  constructor(private prisma: PrismaService) {
    this.workoutGenerator = new WorkoutGenerator(prisma);
    this.mealGenerator = new MealGenerator(prisma);
  }

  async getDailyPlan(userId: string) {
    // Generate both workout and meals concurrently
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
}
