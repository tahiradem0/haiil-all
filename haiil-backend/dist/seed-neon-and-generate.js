"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = require("dotenv");
(0, dotenv_1.config)();
const prisma_service_1 = require("./src/prisma.service");
const nutrition_ai_service_1 = require("./src/modules/nutrition-ai/nutrition-ai.service");
const prisma = new prisma_service_1.PrismaService();
async function seedAndGenerate() {
    try {
        console.log('Creating test user "Tahir Adem"...');
        let user = await prisma.app_users.findFirst({ where: { name: 'Tahir Adem' } });
        if (!user) {
            user = await prisma.app_users.create({
                data: {
                    name: 'Tahir Adem',
                    phone: '+251912345678',
                    email: 'tahir@haiil.com',
                    password_hash: 'test_hash_placeholder',
                }
            });
            console.log(`Created user: ${user.name} (${user.user_id})`);
        }
        else {
            console.log(`User already exists: ${user.name} (${user.user_id})`);
        }
        let profile = await prisma.user_profiles.findFirst({ where: { user_id: user.user_id } });
        if (!profile) {
            profile = await prisma.user_profiles.create({
                data: {
                    user_id: user.user_id,
                    age: 25,
                    sex: 'male',
                    weight_kg: 75,
                    height_cm: 180,
                    goal: 'muscle_gain',
                    fitness_level: 6,
                    meals_per_day: '4',
                    food_culture: 'ethiopian'
                }
            });
            console.log('Created user profile.');
        }
        else {
            console.log('User profile already exists.');
        }
        const foodCount = await prisma.foods.count();
        console.log(`Foods in Neon DB: ${foodCount}`);
        if (foodCount === 0) {
            console.error('No foods in DB! Run the seed script from haiil-nutrition-admin first.');
            return;
        }
        await prisma.mealPlanItem.deleteMany({ where: { mealPlan: { userId: user.user_id } } });
        await prisma.mealPlan.deleteMany({ where: { userId: user.user_id } });
        console.log('Cleared old meal plans.');
        console.log('Generating 7-day meal plan on Neon...');
        await nutrition_ai_service_1.NutritionAIService.generateWeeklyPlan(prisma, user.user_id);
        const plans = await prisma.mealPlan.findMany({
            where: { userId: user.user_id },
            include: { items: true },
            orderBy: { date: 'asc' }
        });
        console.log(`\n✅ Generated ${plans.length} days of meals on Neon DB!`);
        for (const p of plans) {
            console.log(`\nDate: ${p.date.toISOString().split('T')[0]} | Cals: ${p.totalCalories} | Pro: ${p.totalProtein}g`);
            for (const item of p.items) {
                console.log(`  [${item.mealType.toUpperCase()}] ${item.quantity}x ${item.portionName} ${item.foodName} (${item.calories} kcal)`);
            }
        }
    }
    catch (err) {
        console.error('Error:', err);
    }
    finally {
        await prisma.$disconnect();
    }
}
seedAndGenerate();
//# sourceMappingURL=seed-neon-and-generate.js.map