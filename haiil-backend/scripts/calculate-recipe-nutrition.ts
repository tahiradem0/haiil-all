// Recalculates the whole nutrition catalog from the V3 database schema.
//
// Dry run by default: prints each ingredient/food/dish calculation.
// Pass --write to persist recipe per-100g macro/micronutrients, per-serving
// recipe_nutrition_summary, recipe cost fields, derived allergens and tags.
//
// Optional: --region="Addis Ababa" (or NUTRITION_PRICE_REGION).
import 'dotenv/config';
import { PrismaService } from '../src/prisma.service';
import { calculateCatalog, type NutrientValues } from '../src/modules/nutrition-ai/recipe-nutrition.engine';
import {
  loadNutritionCatalog,
  persistNutritionCalculation,
} from '../src/modules/nutrition-ai/recipe-nutrition.repository';

function fmtValues(values: NutrientValues): string {
  const m = values.macros;
  const micro = values.micros;
  return [
    `kcal=${m.calories_kcal}`,
    `P=${m.protein_g}`,
    `C=${m.carbs_g}`,
    `F=${m.fat_g}`,
    `fiber=${m.fiber_g}`,
    `sugar=${m.sugar_g}`,
    `sodium_mg=${micro.sodium_mg}`,
  ].join(' ');
}

async function main() {
  const args = process.argv.slice(2);
  const regionArg = args.find((arg) => arg.startsWith('--region='));
  const region =
    regionArg?.slice('--region='.length) ||
    process.env.NUTRITION_PRICE_REGION ||
    null;
  const write = args.includes('--write');

  const prisma = new PrismaService();
  await prisma.$connect();
  try {
    const input = await loadNutritionCatalog(prisma, region);
    console.log(
      `Loaded ${input.foods.length} foods from database (region: ${region ?? 'none'}).`,
    );
    if (input.foods.length === 0) {
      console.log('Nutrition catalog is empty; nothing to calculate.');
      return;
    }

    const calculation = calculateCatalog(input, { region });
    for (const id of calculation.order) {
      const item = calculation.items[id];
      console.log(`\n${item.name} [${item.food_type}] (${item.id})`);
      console.log(`  per 100g: ${fmtValues(item.per_100g)}`);
      console.log(
        `  allergens=[${item.allergens.join(', ')}] verified=[${item.verified_tags.join(', ')}] colors=[${item.color_tags.join(', ')}]`,
      );
      if (item.recipe) {
        const recipe = item.recipe;
        console.log(
          `  recipe: ${recipe.servings} serving(s), final=${recipe.final_weight_g}g, serving=${recipe.serving_grams}g`,
        );
        console.log(`  per serving: ${fmtValues(recipe.per_serving)}`);
        if (recipe.price) {
          console.log(
            `  cost (${recipe.price.region}): total=${recipe.price.total_etb.toFixed(2)} ETB, per serving=${recipe.price.per_serving_etb.toFixed(2)} ETB`,
          );
        }
        for (const line of recipe.lines) {
          const cost =
            line.price_etb === null ? '' : ` price=${line.price_etb.toFixed(2)} ETB`;
          const purchased =
            line.purchased_grams === null
              ? ''
              : ` as_bought=${line.purchased_grams.toFixed(2)}g`;
          console.log(
            `    - ${line.name}: ${line.grams_equivalent}g (${line.weight_basis})${purchased}${cost}`,
          );
        }
      }
    }

    if (write) {
      const result = await persistNutritionCalculation(prisma, calculation);
      console.log(
        `\nPersisted ${result.saved_food_ids.length} recipe food(s); skipped ${result.skipped_food_ids.length}.`,
      );
    } else {
      console.log('\nDry run complete. Pass --write to persist recipe calculations.');
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
