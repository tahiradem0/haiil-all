// Calculate and (with --write) persist ONLY the three-level seed recipe foods:
// 4 new prepared bases + 3 dishes. Existing catalog recipe foods are never
// passed to persistNutritionCalculation, so their rows are not modified.
//
// Dry-run by default. Uses the existing engine/repository and region.
//   ts-node -P tsconfig.scripts.json scripts/calculate-three-level-dishes.ts [--write] [--region="Addis Ababa"]
import 'dotenv/config';
import { PrismaService } from '../src/prisma.service';
import {
  calculateCatalog,
  type CatalogCalculation,
  type NutrientValues,
} from '../src/modules/nutrition-ai/recipe-nutrition.engine';
import {
  loadNutritionCatalog,
  persistNutritionCalculation,
} from '../src/modules/nutrition-ai/recipe-nutrition.repository';
import {
  REGION,
  SEED_MARKER_PREFIX,
  newRecipeFoods,
} from './data/three-level-dishes';

const WRITE = process.argv.includes('--write');

function fmt(v: number | null): string {
  return v === null || v === undefined ? 'NULL' : String(Math.round(v * 10000) / 10000);
}

function fmtValues(values: NutrientValues): string {
  const m = values.macros;
  const mi = values.micros;
  return [
    `kcal=${fmt(m.calories_kcal)}`,
    `protein_g=${fmt(m.protein_g)}`,
    `carbs_g=${fmt(m.carbs_g)}`,
    `fat_g=${fmt(m.fat_g)}`,
    `fiber_g=${fmt(m.fiber_g)}`,
    `sugar_g=${fmt(m.sugar_g)}`,
    `satfat_g=${fmt(m.saturated_fat_g)}`,
    `transfat_g=${fmt(m.trans_fat_g)}`,
    `chol_mg=${fmt(m.cholesterol_mg)}`,
    `sodium_mg=${fmt(mi.sodium_mg)}`,
    `potassium_mg=${fmt(mi.potassium_mg)}`,
    `calcium_mg=${fmt(mi.calcium_mg)}`,
    `iron_mg=${fmt(mi.iron_mg)}`,
    `magnesium_mg=${fmt(mi.magnesium_mg)}`,
    `zinc_mg=${fmt(mi.zinc_mg)}`,
    `phosphorus_mg=${fmt(mi.phosphorus_mg)}`,
    `vitA_mcg=${fmt(mi.vitamin_a_mcg)}`,
    `vitC_mg=${fmt(mi.vitamin_c_mg)}`,
    `vitD_iu=${fmt(mi.vitamin_d_iu)}`,
    `vitB12_mcg=${fmt(mi.vitamin_b12_mcg)}`,
    `folate_mcg=${fmt(mi.folate_mcg)}`,
  ].join(' ');
}

async function main(): Promise<void> {
  const regionArg = process.argv.find((arg) => arg.startsWith('--region='));
  const region = regionArg?.slice('--region='.length) || process.env.NUTRITION_PRICE_REGION || REGION;

  const prisma = new PrismaService();
  await prisma.$connect();
  try {
    const names = newRecipeFoods.map((item) => item.name);
    const rows = await prisma.foods.findMany({
      where: { name: { in: names } },
      select: { food_id: true, name: true, food_type: true, is_active: true },
    });
    const byName = new Map<string, typeof rows>();
    for (const row of rows) {
      const list = byName.get(row.name) ?? [];
      list.push(row);
      byName.set(row.name, list);
    }
    const idsByName = new Map<string, string>();
    for (const item of newRecipeFoods) {
      const found = byName.get(item.name) ?? [];
      if (found.length !== 1) {
        throw new Error(
          `Expected exactly 1 seeded food named "${item.name}", found ${found.length}`,
        );
      }
      if (found[0].food_type !== item.foodType) {
        throw new Error(
          `Seeded food "${item.name}" has type "${found[0].food_type}", expected "${item.foodType}"`,
        );
      }
      idsByName.set(item.name, found[0].food_id);
    }

    const markedIds = new Set(idsByName.values());
    const sourceRows = await prisma.food_nutrient_sources.findMany({
      where: { food_id: { in: [...markedIds] } },
      select: { food_id: true, source_ref: true },
    });
    const refsByFood = new Map<string, string[]>();
    for (const row of sourceRows) {
      const list = refsByFood.get(row.food_id) ?? [];
      if (row.source_ref) list.push(row.source_ref);
      refsByFood.set(row.food_id, list);
    }
    for (const item of newRecipeFoods) {
      const id = idsByName.get(item.name)!;
      const refs = refsByFood.get(id) ?? [];
      if (!refs.some((ref) => ref.includes(`${SEED_MARKER_PREFIX}${item.key}`))) {
        throw new Error(
          `Seeded food "${item.name}" (${id}) is missing the three-level seed marker; refusing to touch it`,
        );
      }
    }

    const input = await loadNutritionCatalog(prisma, region);
    const calculation = calculateCatalog(input, { region });

    const targetIds = new Set(idsByName.values());
    const existingRecipeIds = calculation.order.filter(
      (id) => calculation.items[id].recipe && !targetIds.has(id),
    );
    const targetOrder = calculation.order.filter((id) => targetIds.has(id));
    const missing = [...targetIds].filter((id) => !targetOrder.includes(id));
    if (missing.length > 0) {
      throw new Error(`Calculation did not return seeded recipe ids: ${missing.join(', ')}`);
    }
    const filtered: CatalogCalculation = {
      region: calculation.region,
      order: targetOrder,
      items: Object.fromEntries(targetOrder.map((id) => [id, calculation.items[id]])),
    };

    console.log(
      `Loaded ${input.foods.length} foods (region: ${region ?? 'none'}). Target recipe foods: ${targetOrder.length}; existing recipe foods left untouched: ${existingRecipeIds.length}.`,
    );
    for (const id of targetOrder) {
      const item = filtered.items[id];
      console.log(`\n${item.name} [${item.food_type}] (${item.id})`);
      console.log(`  active=${item.is_active} planner_eligible=${item.is_planner_eligible}`);
      console.log(`  per 100g: ${fmtValues(item.per_100g)}`);
      console.log(
        `  allergens=[${item.allergens.join(', ')}] verified=[${item.verified_tags.join(', ')}] colors=[${item.color_tags.join(', ')}]`,
      );
      if (item.recipe) {
        const recipe = item.recipe;
        console.log(
          `  recipe: ${recipe.servings} serving(s), final=${recipe.final_weight_g}g, serving=${recipe.serving_grams}g`,
        );
        console.log(`  total batch: ${fmtValues(recipe.total)}`);
        console.log(`  per serving: ${fmtValues(recipe.per_serving)}`);
        if (recipe.price) {
          console.log(
            `  cost (${recipe.price.region}): total=${recipe.price.total_etb.toFixed(4)} ETB, per serving=${recipe.price.per_serving_etb.toFixed(4)} ETB`,
          );
        }
        for (const line of recipe.lines) {
          const cost = line.price_etb === null ? '' : ` price=${line.price_etb.toFixed(4)} ETB`;
          const purchased =
            line.purchased_grams === null
              ? ''
              : ` as_bought=${line.purchased_grams.toFixed(4)}g`;
          console.log(
            `    - ${line.name}: ${line.grams_equivalent}g (${line.weight_basis})${purchased}${cost}`,
          );
        }
      }
    }

    if (WRITE) {
      const result = await persistNutritionCalculation(prisma, filtered);
      console.log(
        `\nPersisted ${result.saved_food_ids.length} seeded recipe food(s); skipped ${result.skipped_food_ids.length}. Existing recipe foods untouched: ${existingRecipeIds.length}.`,
      );
      if (result.saved_food_ids.length !== targetOrder.length || result.skipped_food_ids.length > 0) {
        throw new Error('Not all seeded recipe foods were persisted');
      }
    } else {
      console.log('\nDry run complete. Pass --write to persist ONLY the seeded recipe foods.');
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
