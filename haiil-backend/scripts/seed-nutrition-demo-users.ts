/**
 * Creates/refreshes 30 demo nutrition users and their current-week meal plans.
 *
 * Usage (from haiil-backend):
 *   npm run nutrition:demo-users
 *   ts-node -P tsconfig.scripts.json scripts/seed-nutrition-demo-users.ts --start=2026-12-31
 *
 * The script is idempotent for the demo accounts (emails demo01..demo30@haiil.test).
 * Existing plans for those demo users are removed and regenerated from the
 * active database catalog. Other users are never touched.
 */
import 'dotenv/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../src/prisma.service';
import { NutritionAIService } from '../src/modules/nutrition-ai/nutrition-ai.service';

type DemoSeed = {
  name: string;
  sex: 'male' | 'female';
  age: number;
  heightCm: number;
  weightKg: number;
  goal: 'fat_loss' | 'maintenance' | 'muscle_gain';
  fitnessLevel: number;
  trainingDays: string;
  mealsPerDay: string;
  dailyBudget: 'low' | 'medium' | 'high' | null;
  dailyBudgetEtb: number | null;
  restrictions?: string[];
  allergies?: string[];
  dislikedFoods?: string[];
  avatarColor: string;
};

const DEMO_USERS: DemoSeed[] = [
  { name: 'Abebe Tesfaye', sex: 'male', age: 28, heightCm: 178, weightKg: 76, goal: 'muscle_gain', fitnessLevel: 7, trainingDays: '5', mealsPerDay: '3', dailyBudget: 'high', dailyBudgetEtb: null, avatarColor: '#2f6b4f' },
  { name: 'Aster Bekele', sex: 'female', age: 31, heightCm: 165, weightKg: 62, goal: 'fat_loss', fitnessLevel: 5, trainingDays: '4', mealsPerDay: '3', dailyBudget: 'medium', dailyBudgetEtb: 300, avatarColor: '#b46a4b' },
  { name: 'Dawit Mekonnen', sex: 'male', age: 35, heightCm: 175, weightKg: 72, goal: 'maintenance', fitnessLevel: 5, trainingDays: '3', mealsPerDay: '3', dailyBudget: 'medium', dailyBudgetEtb: null, avatarColor: '#416a8c' },
  { name: 'Selam Tadesse', sex: 'female', age: 26, heightCm: 162, weightKg: 58, goal: 'fat_loss', fitnessLevel: 6, trainingDays: '4', mealsPerDay: '4', dailyBudget: 'medium', dailyBudgetEtb: 250, avatarColor: '#8a5d8f' },
  { name: 'Yonas Girma', sex: 'male', age: 24, heightCm: 180, weightKg: 80, goal: 'muscle_gain', fitnessLevel: 8, trainingDays: '5', mealsPerDay: '4', dailyBudget: 'medium', dailyBudgetEtb: 400, avatarColor: '#a36f2d' },
  { name: 'Hana Lemma', sex: 'female', age: 29, heightCm: 168, weightKg: 64, goal: 'maintenance', fitnessLevel: 4, trainingDays: '3', mealsPerDay: '3', dailyBudget: 'low', dailyBudgetEtb: null, restrictions: ['Halal'], avatarColor: '#3f7d78' },
  { name: 'Samuel Getachew', sex: 'male', age: 42, heightCm: 172, weightKg: 85, goal: 'fat_loss', fitnessLevel: 4, trainingDays: '3', mealsPerDay: '2', dailyBudget: 'low', dailyBudgetEtb: 150, avatarColor: '#7c6a45' },
  { name: 'Meron Alemu', sex: 'female', age: 33, heightCm: 160, weightKg: 60, goal: 'muscle_gain', fitnessLevel: 6, trainingDays: '4', mealsPerDay: '3', dailyBudget: 'high', dailyBudgetEtb: null, restrictions: ['Gluten-free'], avatarColor: '#9a4f5f' },
  { name: 'Kebede Desta', sex: 'male', age: 30, heightCm: 174, weightKg: 70, goal: 'maintenance', fitnessLevel: 5, trainingDays: '3', mealsPerDay: '3', dailyBudget: null, dailyBudgetEtb: null, avatarColor: '#50657c' },
  { name: 'Lidya Assefa', sex: 'female', age: 23, heightCm: 166, weightKg: 57, goal: 'muscle_gain', fitnessLevel: 7, trainingDays: '4', mealsPerDay: '3', dailyBudget: 'medium', dailyBudgetEtb: 300, avatarColor: '#4d7a4f' },
  { name: 'Tesfaye Haile', sex: 'male', age: 38, heightCm: 176, weightKg: 82, goal: 'fat_loss', fitnessLevel: 5, trainingDays: '4', mealsPerDay: '4', dailyBudget: 'low', dailyBudgetEtb: null, restrictions: ['Halal'], avatarColor: '#8b5a3c' },
  { name: 'Bethlehem Kassa', sex: 'female', age: 27, heightCm: 164, weightKg: 59, goal: 'maintenance', fitnessLevel: 5, trainingDays: '3', mealsPerDay: '4', dailyBudget: 'medium', dailyBudgetEtb: 200, avatarColor: '#6e5a8c' },
  { name: 'Nahom Wolde', sex: 'male', age: 21, heightCm: 182, weightKg: 74, goal: 'muscle_gain', fitnessLevel: 8, trainingDays: '6', mealsPerDay: '3', dailyBudget: 'high', dailyBudgetEtb: null, dislikedFoods: ['Beef'], avatarColor: '#2e6b7a' },
  { name: 'Rahel Solomon', sex: 'female', age: 34, heightCm: 163, weightKg: 66, goal: 'fat_loss', fitnessLevel: 5, trainingDays: '3', mealsPerDay: '3', dailyBudget: 'medium', dailyBudgetEtb: 350, restrictions: ['Gluten-free'], avatarColor: '#9c5b46' },
  { name: 'Henok Abebe', sex: 'male', age: 45, heightCm: 170, weightKg: 78, goal: 'maintenance', fitnessLevel: 4, trainingDays: '2', mealsPerDay: '2', dailyBudget: 'medium', dailyBudgetEtb: null, avatarColor: '#4c6a58' },
  { name: 'Eden Gashaw', sex: 'female', age: 25, heightCm: 161, weightKg: 56, goal: 'muscle_gain', fitnessLevel: 6, trainingDays: '4', mealsPerDay: '3', dailyBudget: null, dailyBudgetEtb: null, avatarColor: '#a85c73' },
  { name: 'Solomon Tsegaye', sex: 'male', age: 36, heightCm: 177, weightKg: 79, goal: 'fat_loss', fitnessLevel: 6, trainingDays: '4', mealsPerDay: '3', dailyBudget: 'medium', dailyBudgetEtb: 250, restrictions: ['Halal'], avatarColor: '#566b3d' },
  { name: 'Tsion Yohannes', sex: 'female', age: 28, heightCm: 167, weightKg: 61, goal: 'maintenance', fitnessLevel: 4, trainingDays: '3', mealsPerDay: '3', dailyBudget: 'low', dailyBudgetEtb: null, allergies: ['Fish'], avatarColor: '#3f6880' },
  { name: 'Bereket Assefa', sex: 'male', age: 32, heightCm: 179, weightKg: 83, goal: 'muscle_gain', fitnessLevel: 8, trainingDays: '5', mealsPerDay: '4', dailyBudget: 'high', dailyBudgetEtb: 450, avatarColor: '#96652f' },
  { name: 'Mekdes Girma', sex: 'female', age: 39, heightCm: 158, weightKg: 68, goal: 'fat_loss', fitnessLevel: 4, trainingDays: '3', mealsPerDay: '2', dailyBudget: 'low', dailyBudgetEtb: 150, dislikedFoods: ['Egg'], avatarColor: '#7d4d65' },
  { name: 'Girum Shiferaw', sex: 'male', age: 27, heightCm: 173, weightKg: 71, goal: 'maintenance', fitnessLevel: 5, trainingDays: '3', mealsPerDay: '3', dailyBudget: 'medium', dailyBudgetEtb: null, restrictions: ['Halal'], dislikedFoods: ['Fish'], avatarColor: '#446d64' },
  { name: 'Mulunesh Ayele', sex: 'female', age: 41, heightCm: 160, weightKg: 64, goal: 'fat_loss', fitnessLevel: 4, trainingDays: '2', mealsPerDay: '3', dailyBudget: 'low', dailyBudgetEtb: null, restrictions: ['Halal'], avatarColor: '#8b5240' },
  { name: 'Yared Bekele', sex: 'male', age: 29, heightCm: 176, weightKg: 75, goal: 'muscle_gain', fitnessLevel: 7, trainingDays: '5', mealsPerDay: '3', dailyBudget: 'medium', dailyBudgetEtb: 300, restrictions: ['Gluten-free'], avatarColor: '#3d6f4f' },
  { name: 'Frehiwot Tesema', sex: 'female', age: 30, heightCm: 165, weightKg: 63, goal: 'maintenance', fitnessLevel: 5, trainingDays: '4', mealsPerDay: '4', dailyBudget: 'medium', dailyBudgetEtb: null, avatarColor: '#7a5c95' },
  { name: 'Biniyam Tadesse', sex: 'male', age: 34, heightCm: 174, weightKg: 77, goal: 'fat_loss', fitnessLevel: 6, trainingDays: '4', mealsPerDay: '3', dailyBudget: null, dailyBudgetEtb: null, restrictions: ['Dairy-free'], avatarColor: '#3c7088' },
  { name: 'Genet Alemayehu', sex: 'female', age: 37, heightCm: 159, weightKg: 65, goal: 'muscle_gain', fitnessLevel: 5, trainingDays: '4', mealsPerDay: '3', dailyBudget: 'high', dailyBudgetEtb: 500, restrictions: ['Halal'], avatarColor: '#a26438' },
  { name: 'Mikias Desta', sex: 'male', age: 22, heightCm: 181, weightKg: 72, goal: 'muscle_gain', fitnessLevel: 9, trainingDays: '6', mealsPerDay: '4', dailyBudget: 'high', dailyBudgetEtb: null, dislikedFoods: ['Banana'], avatarColor: '#4c7a58' },
  { name: 'Sara Hussen', sex: 'female', age: 26, heightCm: 163, weightKg: 60, goal: 'fat_loss', fitnessLevel: 5, trainingDays: '3', mealsPerDay: '3', dailyBudget: 'medium', dailyBudgetEtb: 200, restrictions: ['Halal'], dislikedFoods: ['Beef'], avatarColor: '#9e5472' },
  { name: 'Ermias Kassa', sex: 'male', age: 40, heightCm: 171, weightKg: 73, goal: 'maintenance', fitnessLevel: 4, trainingDays: '3', mealsPerDay: '3', dailyBudget: 'low', dailyBudgetEtb: null, restrictions: ['Gluten-free'], avatarColor: '#5e6d46' },
  { name: 'Ruth Solomon', sex: 'female', age: 24, heightCm: 168, weightKg: 58, goal: 'muscle_gain', fitnessLevel: 6, trainingDays: '4', mealsPerDay: '3', dailyBudget: 'medium', dailyBudgetEtb: null, restrictions: ['Halal'], avatarColor: '#3f6f7c' },
];

function addisToday(): string {
  const addisNow = new Date(Date.now() + 3 * 3600 * 1000);
  return addisNow.toISOString().slice(0, 10);
}

function readStartArg(): string | null {
  const arg = process.argv.find((value) => value.startsWith('--start='));
  if (!arg) return null;
  const value = arg.slice('--start='.length).trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

async function main() {
  const prisma = new PrismaService();
  await prisma.$connect();
  const startDate = readStartArg() || addisToday();
  console.log(`Preparing 30 demo users with 7-day plans starting ${startDate}...`);

  const results: Array<{ email: string; userId: string; ok: boolean; error?: string }> = [];

  try {
    for (let index = 0; index < DEMO_USERS.length; index += 1) {
      const seed = DEMO_USERS[index];
      const email = `demo${String(index + 1).padStart(2, '0')}@haiil.test`;

      const user = await prisma.app_users.upsert({
        where: { email },
        update: { name: seed.name },
        create: {
          email,
          name: seed.name,
          password_hash: 'demo-site-only',
        },
      });

      const profileData = {
        age: seed.age,
        sex: seed.sex,
        height_cm: seed.heightCm,
        weight_kg: seed.weightKg,
        goal: seed.goal,
        fitness_level: seed.fitnessLevel,
        training_days: seed.trainingDays,
        meals_per_day: seed.mealsPerDay,
        food_culture: 'ethiopian',
        allergies: seed.allergies ?? [],
        restrictions: seed.restrictions ?? [],
        disliked_foods: seed.dislikedFoods ?? [],
        daily_budget: seed.dailyBudget,
        daily_budget_etb: seed.dailyBudgetEtb,
        meal_budget_etb: null,
        meals_today_override: null,
        weekly_feedback: Prisma.DbNull,
        food_preferences: {},
        nutrition_profiled: true,
        avatar_color: seed.avatarColor,
        updated_at: new Date(),
      };

      await prisma.user_profiles.upsert({
        where: { user_id: user.user_id },
        update: profileData,
        create: { user_id: user.user_id, ...profileData },
      });

      // Demo accounts are fully regenerated from scratch each run.
      await prisma.mealPlan.deleteMany({ where: { userId: user.user_id } });

      try {
        await NutritionAIService.generateWeeklyPlan(prisma, user.user_id, {
          regenerate: true,
          startDate,
        });
        const days = await prisma.mealPlan.count({ where: { userId: user.user_id } });
        console.log(`OK ${String(index + 1).padStart(2, '0')} ${email} (${seed.name}): ${days} days`);
        results.push({ email, userId: user.user_id, ok: true });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`FAILED ${String(index + 1).padStart(2, '0')} ${email} (${seed.name}): ${message}`);
        results.push({ email, userId: user.user_id, ok: false, error: message });
      }
    }

    const ok = results.filter((item) => item.ok).length;
    const failed = results.length - ok;
    console.log(`\nDone: ${ok}/${results.length} demo users generated, ${failed} failed.`);
    if (failed > 0) {
      console.log(JSON.stringify(results.filter((item) => !item.ok), null, 2));
      process.exitCode = 1;
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack || error.message : error);
  process.exit(1);
});
