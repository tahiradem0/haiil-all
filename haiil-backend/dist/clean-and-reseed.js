"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = require("dotenv");
(0, dotenv_1.config)();
const prisma_service_1 = require("./src/prisma.service");
const nutrition_ai_service_1 = require("./src/modules/nutrition-ai/nutrition-ai.service");
const prisma = new prisma_service_1.PrismaService();
const REAL_FOOD_NAMES = [
    'Egg (Whole, Raw)',
    'Milk (Whole)',
    'Bread (White) Updated',
    'Injera',
    'Rice (Cooked)',
    'Shiro Wot',
];
const NEW_FOODS = [
    {
        name: 'Banana',
        food_culture: 'global',
        food_type: 'raw',
        image_url: 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=600&q=80',
        macros: { calories_kcal: 89, protein_g: 1.1, carbs_g: 22.8, fat_g: 0.3, fiber_g: 2.6 },
        portions: [{ portion_name: '1 medium banana', grams_equivalent: 118, is_default: true }],
    },
    {
        name: 'Chicken Breast (Grilled)',
        food_culture: 'global',
        food_type: 'cooked',
        image_url: 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?w=600&q=80',
        macros: { calories_kcal: 165, protein_g: 31, carbs_g: 0, fat_g: 3.6, fiber_g: 0 },
        portions: [{ portion_name: '1 breast (120g)', grams_equivalent: 120, is_default: true }],
    },
    {
        name: 'Avocado',
        food_culture: 'global',
        food_type: 'raw',
        image_url: 'https://images.unsplash.com/photo-1523049673857-eb18f1d7b578?w=600&q=80',
        macros: { calories_kcal: 160, protein_g: 2, carbs_g: 8.5, fat_g: 14.7, fiber_g: 6.7 },
        portions: [{ portion_name: '1/2 avocado', grams_equivalent: 68, is_default: true }],
    },
    {
        name: 'Lentil Stew (Misir Wot)',
        food_culture: 'ethiopian',
        food_type: 'cooked',
        image_url: 'https://images.unsplash.com/photo-1546549032-9571cd6b27df?w=600&q=80',
        macros: { calories_kcal: 116, protein_g: 9, carbs_g: 20, fat_g: 0.4, fiber_g: 7.9 },
        portions: [{ portion_name: '1 bowl (200g)', grams_equivalent: 200, is_default: true }],
    },
    {
        name: 'Peanuts (Roasted)',
        food_culture: 'global',
        food_type: 'snack',
        image_url: 'https://images.unsplash.com/photo-1567892737950-30c4db37cd89?w=600&q=80',
        macros: { calories_kcal: 567, protein_g: 25.8, carbs_g: 16.1, fat_g: 49.2, fiber_g: 8.5 },
        portions: [{ portion_name: '1 handful (30g)', grams_equivalent: 30, is_default: true }],
    },
    {
        name: 'Yogurt (Plain)',
        food_culture: 'global',
        food_type: 'raw',
        image_url: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=600&q=80',
        macros: { calories_kcal: 61, protein_g: 3.5, carbs_g: 4.7, fat_g: 3.3, fiber_g: 0 },
        portions: [{ portion_name: '1 cup (245g)', grams_equivalent: 245, is_default: true }],
    },
];
async function cleanAndReseed() {
    try {
        const realFoods = await prisma.foods.findMany({
            where: { name: { in: REAL_FOOD_NAMES } },
            select: { food_id: true, name: true }
        });
        const realIds = realFoods.map(f => f.food_id);
        console.log(`Found ${realFoods.length} real foods:`, realFoods.map(f => f.name));
        const ghostFoods = await prisma.foods.findMany({
            where: { food_id: { notIn: realIds } },
            select: { food_id: true, name: true }
        });
        console.log(`Found ${ghostFoods.length} ghost foods to delete...`);
        if (ghostFoods.length > 0) {
            const ghostIds = ghostFoods.map(f => f.food_id);
            await prisma.food_macronutrients.deleteMany({ where: { food_id: { in: ghostIds } } });
            await prisma.food_micronutrients.deleteMany({ where: { food_id: { in: ghostIds } } });
            await prisma.food_portions.deleteMany({ where: { food_id: { in: ghostIds } } });
            await prisma.food_macro_index.deleteMany({ where: { food_id: { in: ghostIds } } });
            await prisma.food_goal_scores.deleteMany({ where: { food_id: { in: ghostIds } } });
            await prisma.food_quality_metrics.deleteMany({ where: { food_id: { in: ghostIds } } });
            await prisma.food_allergens.deleteMany({ where: { food_id: { in: ghostIds } } });
            await prisma.food_tag_map.deleteMany({ where: { food_id: { in: ghostIds } } });
            await prisma.food_meal_suitability.deleteMany({ where: { food_id: { in: ghostIds } } });
            await prisma.mealPlanItem.deleteMany({ where: { foodId: { in: ghostIds } } });
            await prisma.foods.deleteMany({ where: { food_id: { in: ghostIds } } });
            console.log(`✅ Deleted ${ghostFoods.length} ghost foods.`);
        }
        console.log('\nAdding new foods...');
        for (const nf of NEW_FOODS) {
            const existing = await prisma.foods.findFirst({ where: { name: nf.name } });
            if (existing) {
                console.log(`  "${nf.name}" already exists, skipping.`);
                continue;
            }
            const food = await prisma.foods.create({
                data: {
                    name: nf.name,
                    food_culture: nf.food_culture,
                    food_type: nf.food_type,
                    image_url: nf.image_url,
                    in_season_months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
                    is_active: true,
                }
            });
            await prisma.food_macronutrients.create({
                data: {
                    food_id: food.food_id,
                    calories_kcal: nf.macros.calories_kcal,
                    protein_g: nf.macros.protein_g,
                    carbs_g: nf.macros.carbs_g,
                    fat_g: nf.macros.fat_g,
                    fiber_g: nf.macros.fiber_g,
                }
            });
            for (const p of nf.portions) {
                await prisma.food_portions.create({
                    data: {
                        food_id: food.food_id,
                        portion_name: p.portion_name,
                        grams_equivalent: p.grams_equivalent,
                        is_default: p.is_default,
                    }
                });
            }
            const density = nf.macros.calories_kcal / 100;
            const protDensity = nf.macros.protein_g / (nf.macros.protein_g + nf.macros.carbs_g + nf.macros.fat_g + 0.01);
            const carbDensity = nf.macros.carbs_g / (nf.macros.protein_g + nf.macros.carbs_g + nf.macros.fat_g + 0.01);
            await prisma.food_macro_index.create({
                data: {
                    food_id: food.food_id,
                    calorie_density: density,
                    protein_density: protDensity,
                    carb_density: carbDensity,
                }
            });
            console.log(`  ✅ Added "${nf.name}"`);
        }
        const finalCount = await prisma.foods.count();
        const finalFoods = await prisma.foods.findMany({ select: { name: true } });
        console.log(`\n📦 Total foods in DB: ${finalCount}`);
        finalFoods.forEach(f => console.log(`  • ${f.name}`));
        const user = await prisma.app_users.findFirst({ where: { name: 'Tahir Adem' } });
        if (user) {
            await prisma.mealPlanItem.deleteMany({ where: { mealPlan: { userId: user.user_id } } });
            await prisma.mealPlan.deleteMany({ where: { userId: user.user_id } });
            console.log('\nCleared old meal plans.');
            console.log('Generating 7-day meal plan with ONLY real foods...');
            await nutrition_ai_service_1.NutritionAIService.generateWeeklyPlan(prisma, user.user_id);
            const plans = await prisma.mealPlan.findMany({
                where: { userId: user.user_id },
                include: { items: true },
                orderBy: { date: 'asc' }
            });
            console.log(`\n✅ Generated ${plans.length} days of meals!`);
            for (const p of plans) {
                console.log(`\nDate: ${p.date.toISOString().split('T')[0]} | Cals: ${p.totalCalories} | Pro: ${p.totalProtein}g`);
                for (const item of p.items) {
                    console.log(`  [${item.mealType.toUpperCase()}] ${item.quantity}x ${item.portionName} ${item.foodName} (${item.calories} kcal)`);
                }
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
cleanAndReseed();
//# sourceMappingURL=clean-and-reseed.js.map