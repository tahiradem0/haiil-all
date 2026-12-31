// Prints real database-backed meal compositions for manual verification.
// Usage (from haiil-backend):
//   npx ts-node -P tsconfig.scripts.json scripts/preview-meal-composer.ts
// Optional: --user=<uuid> to load that user's profile/budget instead of demo rules.
import 'dotenv/config';
import { PrismaService } from '../src/prisma.service';
import { composeMealsFromDatabase, composeMealsForUser } from '../src/modules/nutrition-ai/meal-composer.service';
import type { MealPeriod, MealTarget } from '../src/modules/nutrition-ai/meal-composer.engine';

const PERIODS: Array<{ mealPeriod: MealPeriod; target: MealTarget; share: number }> = [
  { mealPeriod: 'breakfast', target: { calories: 450, protein: 25, fiber: 8 }, share: 0.25 },
  { mealPeriod: 'lunch', target: { calories: 700, protein: 45, fiber: 12 }, share: 0.35 },
  { mealPeriod: 'dinner', target: { calories: 650, protein: 40, fiber: 10 }, share: 0.3 },
  { mealPeriod: 'snack', target: { calories: 200, protein: 12, fiber: 4 }, share: 0.1 },
];

async function main() {
  const prisma = new PrismaService();
  await prisma.$connect();
  try {
    const userArg = process.argv.find((arg) => arg.startsWith('--user='));
    const userId = userArg?.slice('--user='.length);
    for (const item of PERIODS) {
      const result = userId
        ? await composeMealsForUser(prisma, userId, {
            mealPeriod: item.mealPeriod,
            target: item.target,
            dailyBudgetShare: item.share,
            maxSuggestions: 3,
          })
        : await composeMealsFromDatabase(prisma, {
            mealPeriod: item.mealPeriod,
            target: item.target,
            mealBudgetEtb: 120,
            maxSuggestions: 3,
          });
      console.log(`\n=== ${item.mealPeriod} (eligible mains ${result.meta.eligibleMainCount}, addons ${result.meta.eligibleAddonCount}) ===`);
      console.log(
        JSON.stringify(
          result.suggestions.map((suggestion) => ({
            id: suggestion.id,
            name: suggestion.name,
            main: {
              foodId: suggestion.main.foodId,
              name: suggestion.main.name,
              portionName: suggestion.main.portionName,
              grams: suggestion.main.portionGrams,
              servings: suggestion.main.servings,
              calories: suggestion.main.calories,
              protein: suggestion.main.protein,
            },
            addons: suggestion.addons.map((addon) => ({
              foodId: addon.foodId,
              name: addon.name,
              portionName: addon.portionName,
              grams: addon.portionGrams,
              servings: addon.servings,
              calories: addon.calories,
              protein: addon.protein,
            })),
            nutrition: {
              calories: suggestion.nutrition.calories,
              protein: suggestion.nutrition.protein,
              carbs: suggestion.nutrition.carbs,
              fat: suggestion.nutrition.fat,
              fiber: suggestion.nutrition.fiber,
              complete: suggestion.nutrition.complete,
              missingCount: suggestion.nutrition.missing.length,
            },
            cost: suggestion.cost,
            budget: suggestion.budget,
            suitability: suggestion.nutritionalSuitability,
            reason: suggestion.reason,
            dataQuality: suggestion.dataQuality,
          })),
          null,
          2,
        ),
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack || error.message : error);
  process.exit(1);
});
