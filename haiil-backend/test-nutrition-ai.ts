import { config } from 'dotenv';
config();

import { PrismaService } from './src/prisma.service';
import { NutritionAIService } from './src/modules/nutrition-ai/nutrition-ai.service';

const prisma = new PrismaService();

async function runTest() {
  try {
    const rawCount: any = await prisma.$queryRaw`SELECT COUNT(*) as c FROM foods`;
    const prismaCount = await prisma.foods.count();
    console.log(`[Debug] rawCount = ${Number(rawCount[0].c)}, prismaCount = ${prismaCount}`);
    
    // Check if active foods exist
    const activeCount = await prisma.foods.count({ where: { is_active: true } });
    console.log(`[Debug] activeCount = ${activeCount}`);

    // 1. Find Tahir Adem
    let user = await prisma.app_users.findFirst({
      where: { name: 'Tahir Adem' },
      include: { user_profiles: true }
    });

    if (!user) {
      console.log('User Tahir Adem not found. Falling back to first user...');
      user = await prisma.app_users.findFirst({ include: { user_profiles: true } });
    }

    if (!user) {
      console.error('No users found in database at all.');
      return;
    }

    console.log(`Found user: ${user.name} (ID: ${user.user_id})`);

    // Ensure they have a profile
    if (!user.user_profiles) {
      console.log('Creating dummy profile for testing...');
      await prisma.user_profiles.create({
        data: {
          user_id: user.user_id,
          age: 25,
          sex: 'male',
          weight_kg: 75,
          height_cm: 180,
          goal: 'muscle_gain',
          fitness_level: 6,
          meals_per_day: '3',
          food_culture: 'ethiopian'
        }
      });
    }

    // 2. Run the AI Generator
    console.log('Generating 7-day meal plan...');
    await NutritionAIService.generateWeeklyPlan(prisma as any, user.user_id);

    // 3. Output the generated plans
    console.log('\n--- VERIFICATION RESULTS ---');
    const plans = await prisma.mealPlan.findMany({
      where: { userId: user.user_id },
      include: { items: true },
      orderBy: { date: 'asc' }
    });

    console.log(`Generated ${plans.length} days of meals.`);
    for (const p of plans) {
      console.log(`\nDate: ${p.date.toISOString().split('T')[0]} | Total Cals: ${p.totalCalories} | Pro: ${p.totalProtein}g`);
      for (const item of p.items) {
        console.log(`  [${item.mealType.toUpperCase()}] ${item.quantity}x ${item.portionName} ${item.foodName} (${item.calories} kcal)`);
      }
    }

  } catch (err) {
    console.error('Test failed:', err);
  } finally {
    await prisma.$disconnect();
  }
}

runTest();
