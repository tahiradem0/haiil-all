// Produces a food-data coverage report for the active nutrition catalogue.
// Usage (from haiil-backend):
//   npx ts-node -P tsconfig.scripts.json scripts/report-nutrition-coverage.ts
// Optional: --region=<name> (defaults to NUTRITION_PRICE_REGION or Addis Ababa)
// Optional: --json=<path> to also write machine-readable output.
import 'dotenv/config';
import fs from 'node:fs';
import { PrismaService } from '../src/prisma.service';
import { loadNutritionCatalog } from '../src/modules/nutrition-ai/recipe-nutrition.repository';
import {
  calculateCatalog,
  MACRO_KEYS,
  MICRO_KEYS,
  type CatalogInput,
  type FoodDefinition,
} from '../src/modules/nutrition-ai/recipe-nutrition.engine';

// Approved list of 27 Main Prepared Foods. `dbName` documents the verified
// mapping/equivalence to an existing or newly drafted database record.
const APPROVED_27: Array<{ approved: string; dbName: string; note?: string }> = [
  { approved: 'Shiro Wot', dbName: 'Shiro wot', note: 'existing inactive recipe' },
  { approved: 'Tegabino Shiro', dbName: 'Tegabino Shiro', note: 'created draft' },
  { approved: 'Misir Wot', dbName: 'Misir Wot (Red Lentil Stew)', note: 'active verified recipe' },
  { approved: 'Kik Wot', dbName: 'Kik Wot', note: 'created draft' },
  { approved: 'Firfir', dbName: 'Firfir', note: 'created draft' },
  { approved: 'Doro Wot', dbName: 'Doro Wot (Chicken Stew with Berbere & Egg)', note: 'active verified recipe' },
  { approved: 'Siga Wot', dbName: 'Key Wot (Beef Stew with Berbere)', note: 'active verified beef stew maps to Siga Wot' },
  { approved: 'Alicha Siga Wot', dbName: 'Alicha Siga Wot', note: 'created draft' },
  { approved: 'Tibs', dbName: 'Tibs', note: 'created draft' },
  { approved: 'Awaze Tibs', dbName: 'Awaze Tibs', note: 'created draft' },
  { approved: 'Kitfo (cooked only)', dbName: 'Kitfo', note: 'created cooked-only draft; raw kitfo not approved' },
  { approved: 'Dulet (cooked only)', dbName: 'Dulet', note: 'created cooked-only draft; raw dulet not approved' },
  { approved: 'Gomen', dbName: 'Gomen (Collard Greens with Garlic)', note: 'active verified recipe' },
  { approved: 'Dinich Wot', dbName: 'Dinich Wot', note: 'created draft' },
  { approved: 'Fasolia', dbName: 'Fasolia (Green Beans & Carrot Stir-Fry)', note: 'active verified recipe' },
  { approved: 'Tikil Gomen', dbName: 'Tikil Gomen', note: 'created draft' },
  { approved: 'Kik Alicha', dbName: 'Kik Alicha (Yellow Split Pea Stew)', note: 'active verified recipe' },
  { approved: 'Enkulal Firfir', dbName: 'Enkulal Firfir', note: 'created draft' },
  { approved: 'Pasta', dbName: 'Pasta', note: 'created draft' },
  { approved: 'Macaroni', dbName: 'Macaroni with Tomato & Onion', note: 'active verified Macaroni recipe' },
  { approved: 'Chechebsa', dbName: 'Chechebsa', note: 'created draft' },
  { approved: 'Kinche', dbName: 'Kinche', note: 'existing inactive recipe' },
  { approved: 'Ful', dbName: 'Ful', note: 'created draft' },
  { approved: 'Quanta Firfir', dbName: 'Quanta Firfir', note: 'created draft' },
  { approved: 'Asa Tibs', dbName: 'Asa Tibs', note: 'created draft' },
  { approved: 'Asa Gulash', dbName: 'Asa Gulash', note: 'created draft' },
  { approved: 'Lasagna', dbName: 'Lasagna', note: 'created draft' },
];

const MACRO_KEYS_LIST = [...MACRO_KEYS];
const MICRO_KEYS_LIST = [...MICRO_KEYS];

function nutritionComplete(food: FoodDefinition, calc: ReturnType<typeof calculateCatalog>): boolean {
  const item = calc.items[food.id];
  if (!item) return false;
  const values = item.per_100g;
  for (const key of MACRO_KEYS_LIST) {
    if (values.macros[key] === null || values.macros[key] === undefined || !Number.isFinite(values.macros[key] as number)) {
      return false;
    }
  }
  for (const key of MICRO_KEYS_LIST) {
    if (values.micros[key] === null || values.micros[key] === undefined || !Number.isFinite(values.micros[key] as number)) {
      return false;
    }
  }
  return true;
}

function activeNutritionIncompleteNames(
  food: FoodDefinition,
  calc: ReturnType<typeof calculateCatalog>,
): string[] {
  const item = calc.items[food.id];
  if (!item) return ['all nutrition values'];
  const missing: string[] = [];
  for (const key of MACRO_KEYS_LIST) {
    const value = item.per_100g.macros[key];
    if (value === null || value === undefined || !Number.isFinite(value as number)) missing.push(key);
  }
  for (const key of MICRO_KEYS_LIST) {
    const value = item.per_100g.micros[key];
    if (value === null || value === undefined || !Number.isFinite(value as number)) missing.push(key);
  }
  return missing;
}

function priceComplete(food: FoodDefinition, calc: ReturnType<typeof calculateCatalog>): boolean {
  const item = calc.items[food.id];
  if (!item) return false;
  if (food.recipe) {
    const price = item.recipe?.price;
    return Boolean(
      price &&
        Number.isFinite(price.min_per_serving_etb) &&
        Number.isFinite(price.max_per_serving_etb) &&
        price.max_per_serving_etb >= price.min_per_serving_etb,
    );
  }
  return (food.prices ?? []).some(
    (price) =>
      price.avg_price_per_kg !== null &&
      price.avg_price_per_kg !== undefined &&
      Number.isFinite(Number(price.avg_price_per_kg)) &&
      Number(price.avg_price_per_kg) > 0,
  );
}

function portionComplete(food: FoodDefinition): boolean {
  return (food.portions ?? []).some(
    (portion) => portion.is_default && Number(portion.grams_equivalent) > 0,
  );
}

// Strict production-ready definition: complete macro + micronutrient data,
// complete price, default edible portion and known cooking requirement.
function isProductionEligible(food: FoodDefinition, calc: ReturnType<typeof calculateCatalog>): boolean {
  if (!food.is_active) return false;
  if (food.menu_role !== 'main_prepared' && food.menu_role !== 'simple_addon') return false;
  if (food.menu_role === 'main_prepared' && !food.recipe) return false;
  if (food.menu_role === 'simple_addon' && !portionComplete(food)) return false;
  if (food.menu_role === 'main_prepared' && !portionComplete(food)) return false;
  if (food.requires_cooking === null || food.requires_cooking === undefined) return false;
  if (!nutritionComplete(food, calc)) return false;
  if (!priceComplete(food, calc)) return false;
  return true;
}

// Mirrors the composer's own structural eligibility check: the food has a
// calculation, and either a recipe (mains) or a default edible portion
// (add-ons). Foods with partial optional micronutrients still pass this check
// and are returned with an explicit partial-nutrition data-quality warning.
function isComposerEligible(food: FoodDefinition, calc: ReturnType<typeof calculateCatalog>): boolean {
  if (!food.is_active) return false;
  if (food.menu_role !== 'main_prepared' && food.menu_role !== 'simple_addon') return false;
  if (!calc.items[food.id]) return false;
  if (food.menu_role === 'main_prepared') return Boolean(food.recipe);
  return portionComplete(food);
}

function compactList(items: string[], max = 12): string {
  if (items.length <= max) return items.join(', ') || '—';
  return `${items.slice(0, max).join(', ')} … (+${items.length - max} more)`;
}

async function main() {
  const regionArg = process.argv.find((arg) => arg.startsWith('--region='));
  const region = regionArg?.slice('--region='.length) || process.env.NUTRITION_PRICE_REGION || 'Addis Ababa';
  const jsonArg = process.argv.find((arg) => arg.startsWith('--json='));
  const jsonPath = jsonArg?.slice('--json='.length);

  const prisma = new PrismaService();
  await prisma.$connect();
  try {
    const catalogInput: CatalogInput = await loadNutritionCatalog(prisma, region, { activeOnly: false });
    const foods = catalogInput.foods;
    // Draft records deliberately have no nutrients, so they are excluded from
    // the calculation input. Active foods and recipe-bearing inactive records
    // (plus their ingredient closure) can be evaluated normally.
    const calc = calculateCatalog(
      { ...catalogInput, foods: foods.filter((food) => food.is_active || Boolean(food.recipe)) },
      { region },
    );
    const byName = new Map(foods.map((food) => [food.name.toLowerCase(), food]));
    const active = foods.filter((food) => food.is_active);
    const inactive = foods.filter((food) => !food.is_active);

    const eligibility = new Map(
      foods.map((food) => [food.id, isProductionEligible(food, calc)] as const),
    );
    const composerEligible = new Map(
      foods.map((food) => [food.id, isComposerEligible(food, calc)] as const),
    );
    const nutrition = new Map(
      foods.map((food) => [food.id, nutritionComplete(food, calc)] as const),
    );
    const prices = new Map(
      foods.map((food) => [food.id, priceComplete(food, calc)] as const),
    );
    const portions = new Map(
      foods.map((food) => [food.id, portionComplete(food)] as const),
    );

    const pairingCount = await prisma.food_pairing_rules.count().catch(() => 0);
    const suitabilityRows = await prisma.food_meal_suitability.count().catch(() => 0);
    const suitabilityFoodIds = await prisma.food_meal_suitability
      .findMany({ select: { food_id: true } })
      .then((rows: any[]) => new Set(rows.map((row) => String(row.food_id))))
      .catch(() => new Set<string>());

    const approvedRows = APPROVED_27.map((entry, index) => {
      const food = byName.get(entry.dbName.toLowerCase());
      if (!food) {
        return {
          number: index + 1,
          ...entry,
          found: false,
          active: false,
          status: 'MISSING',
          productionEligible: false,
          nutritionComplete: false,
          priceComplete: false,
          portionComplete: false,
          hasRecipe: false,
        };
      }
      const eligible = eligibility.get(food.id) === true;
      const composable = composerEligible.get(food.id) === true;
      const hasRecipe = Boolean(food.recipe);
      return {
        number: index + 1,
        ...entry,
        found: true,
        active: food.is_active,
        menuRole: food.menu_role ?? null,
        status: food.is_active
          ? eligible
            ? 'active production-eligible'
            : composable
              ? 'active composer-eligible (partial nutrient data)'
              : 'active but incomplete'
          : hasRecipe
            ? 'inactive verified recipe data'
            : 'inactive draft (missing all data)',
        productionEligible: eligible,
        composerEligible: composable,
        nutritionComplete: nutrition.get(food.id) === true,
        priceComplete: prices.get(food.id) === true,
        portionComplete: portions.get(food.id) === true,
        hasRecipe,
      };
    });
    const approvedDbIds = new Set(
      approvedRows
        .map((row) => byName.get(row.dbName.toLowerCase()))
        .filter((food): food is FoodDefinition => Boolean(food))
        .map((food) => food.id),
    );

    const activeMains = active.filter((food) => food.menu_role === 'main_prepared');
    const activeAddons = active.filter((food) => food.menu_role === 'simple_addon');
    const activeDrinkables = active.filter((food) => food.menu_role === 'drinkable');
    const activeUnclassified = active.filter((food) => !food.menu_role);
    const inactiveDrinkables = inactive.filter((food) => food.menu_role === 'drinkable');
    const inactiveMains = inactive.filter((food) => food.menu_role === 'main_prepared');

    const activeEligible = active.filter((food) => eligibility.get(food.id));
    const activeEligibleMains = activeEligible.filter((food) => food.menu_role === 'main_prepared');
    const activeEligibleAddons = activeEligible.filter((food) => food.menu_role === 'simple_addon');
    const activeComposerEligible = active.filter((food) => composerEligible.get(food.id));
    const activeComposerEligibleMains = activeComposerEligible.filter(
      (food) => food.menu_role === 'main_prepared',
    );
    const activeComposerEligibleAddons = activeComposerEligible.filter(
      (food) => food.menu_role === 'simple_addon',
    );
    const activeComposerOnlyPartial = activeComposerEligible.filter(
      (food) => !eligibility.get(food.id),
    );
    const activeClassified = active.filter(
      (food) =>
        food.menu_role === 'main_prepared' ||
        food.menu_role === 'simple_addon' ||
        food.menu_role === 'drinkable',
    );
    const activeNutritionIncomplete = active.filter((food) => !nutrition.get(food.id));
    const activePriceIncomplete = active.filter((food) => !prices.get(food.id));
    const activePortionIncomplete = active.filter((food) => !portions.get(food.id));
    const classifiedNutritionIncomplete = activeClassified.filter((food) => !nutrition.get(food.id));
    const classifiedPriceIncomplete = activeClassified.filter((food) => !prices.get(food.id));
    const classifiedPortionIncomplete = activeClassified.filter((food) => !portions.get(food.id));
    const classifiedSuitabilityMissing = activeClassified.filter((food) => !suitabilityFoodIds.has(food.id));
    const notEligibleClassified = activeClassified.filter((food) => !eligibility.get(food.id));

    const extras = activeMains.filter((food) => !approvedDbIds.has(food.id));
    const drafts = inactiveMains;
    const draftWithRecipe = drafts.filter((food) => Boolean(food.recipe));
    const draftWithoutRecipe = drafts.filter((food) => !food.recipe);

    const report = {
      generatedAt: new Date().toISOString(),
      region,
      totals: {
        foods: foods.length,
        active: active.length,
        inactive: inactive.length,
        activeMainPrepared: activeMains.length,
        activeSimpleAddon: activeAddons.length,
        activeDrinkable: activeDrinkables.length,
        activeUnclassified: activeUnclassified.length,
        inactiveDrinkable: inactiveDrinkables.length,
        inactiveMainPrepared: inactiveMains.length,
        activeClassified: activeClassified.length,
        activeProductionEligible: activeEligible.length,
        activeProductionEligibleMains: activeEligibleMains.length,
        activeProductionEligibleAddons: activeEligibleAddons.length,
        activeComposerEligible: activeComposerEligible.length,
        activeComposerEligibleMains: activeComposerEligibleMains.length,
        activeComposerEligibleAddons: activeComposerEligibleAddons.length,
        suitabilityRows,
        suitabilityFoods: suitabilityFoodIds.size,
        pairingRules: pairingCount,
      },
      approved27: {
        approved: APPROVED_27.length,
        mapped: approvedRows.filter((row) => row.found).length,
        missing: approvedRows.filter((row) => !row.found).map((row) => row.approved),
        activeProductionEligible: approvedRows.filter((row) => row.productionEligible).length,
        inactiveVerifiedRecipe: approvedRows.filter((row) => !row.active && row.hasRecipe).length,
        inactiveDrafts: approvedRows.filter((row) => !row.active && !row.hasRecipe).length,
        rows: approvedRows,
      },
      coverage: {
        activeNutritionComplete: active.length - activeNutritionIncomplete.length,
        activeNutritionIncomplete: activeNutritionIncomplete.map((food) => food.name),
        activePriceComplete: active.length - activePriceIncomplete.length,
        activePriceIncomplete: activePriceIncomplete.map((food) => food.name),
        activePortionComplete: active.length - activePortionIncomplete.length,
        activePortionIncomplete: activePortionIncomplete.map((food) => food.name),
        classifiedNutritionIncomplete: classifiedNutritionIncomplete.map((food) => food.name),
        classifiedPriceIncomplete: classifiedPriceIncomplete.map((food) => food.name),
        classifiedPortionIncomplete: classifiedPortionIncomplete.map((food) => food.name),
        classifiedSuitabilityMissing: classifiedSuitabilityMissing.map((food) => food.name),
      },
      productionEligible: {
        all: activeEligible.map((food) => ({
          name: food.name,
          role: food.menu_role,
          requiresCooking: food.requires_cooking,
        })),
        mains: activeEligibleMains.map((food) => food.name),
        addons: activeEligibleAddons.map((food) => food.name),
      },
      composerEligible: {
        all: activeComposerEligible.map((food) => ({
          name: food.name,
          role: food.menu_role,
          nutrientComplete: nutrition.get(food.id) === true,
        })),
        mains: activeComposerEligibleMains.map((food) => food.name),
        addons: activeComposerEligibleAddons.map((food) => food.name),
        partialNutritionOnly: activeComposerOnlyPartial.map((food) => ({
          name: food.name,
          role: food.menu_role,
          incompleteNutrients: activeNutritionIncompleteNames(food, calc),
        })),
      },
      classifiedButNotEligible: notEligibleClassified.map((food) => ({
        name: food.name,
        role: food.menu_role,
        active: food.is_active,
        nutritionComplete: nutrition.get(food.id) === true,
        priceComplete: prices.get(food.id) === true,
        portionComplete: portions.get(food.id) === true,
        hasRecipe: Boolean(food.recipe),
      })),
      additionalVerifiedMainsOutsideApproved27: extras.map((food) => ({
        name: food.name,
        productionEligible: eligibility.get(food.id) === true,
      })),
      inactiveMainPrepared: drafts.map((food) => ({
        name: food.name,
        hasRecipe: Boolean(food.recipe),
        nutritionComplete: nutrition.get(food.id) === true,
        priceComplete: prices.get(food.id) === true,
        portionComplete: portions.get(food.id) === true,
        productionEligible: false,
      })),
      inactiveDrinkables: inactiveDrinkables.map((food) => ({
        name: food.name,
        nutritionComplete: nutrition.get(food.id) === true,
        priceComplete: prices.get(food.id) === true,
        portionComplete: portions.get(food.id) === true,
        productionEligible: false,
      })),
    };

    const lines: string[] = [];
    lines.push(`# Nutrition Food-Data Coverage Report`);
    lines.push('');
    lines.push(`Region: **${region}**  `);
    lines.push(`Generated: ${report.generatedAt}`);
    lines.push('');
    lines.push('## Summary');
    lines.push('');
    lines.push(`- Foods in database: **${report.totals.foods}** (${report.totals.active} active, ${report.totals.inactive} inactive)`);
    lines.push(`- Active classified: **${report.totals.activeClassified}** (${report.totals.activeMainPrepared} main_prepared, ${report.totals.activeSimpleAddon} simple_addon, ${report.totals.activeDrinkable} drinkable)`);
    lines.push(`- Active unclassified ingredients (not offered): **${report.totals.activeUnclassified}**`);
    lines.push(`- Strict production-eligible active foods (complete nutrition + price + portion): **${report.totals.activeProductionEligible}** (${report.totals.activeProductionEligibleMains} mains, ${report.totals.activeProductionEligibleAddons} add-ons)`);
    lines.push(`- Composer-eligible active foods (structurally recommendable; includes partial-nutrient foods with explicit warnings): **${report.totals.activeComposerEligible}** (${report.totals.activeComposerEligibleMains} mains, ${report.totals.activeComposerEligibleAddons} add-ons)`);
    lines.push(`- Active drinkables: **${report.totals.activeDrinkable}** (draft disabled drinkables: ${report.totals.inactiveDrinkable})`);
    lines.push(`- Suitability coverage: **${report.totals.suitabilityFoods} foods / ${report.totals.suitabilityRows} rows**; pairing rules: **${report.totals.pairingRules}**`);
    lines.push('');
    lines.push('## Approved 27 Main Prepared Foods');
    lines.push('');
    lines.push(`- Approved: **${report.approved27.approved}**; mapped in DB: **${report.approved27.mapped}**; missing: **${report.approved27.missing.length}**`);
    lines.push(`- Active production-eligible: **${report.approved27.activeProductionEligible}**`);
    lines.push(`- Existing inactive with verified recipe data (not activated): **${report.approved27.inactiveVerifiedRecipe}**`);
    lines.push(`- Inactive drafts pending recipe/nutrition/portion/price verification: **${report.approved27.inactiveDrafts}**`);
    lines.push('');
    lines.push('| # | Approved food | DB record | Status | Notes |');
    lines.push('|---|---|---|---|---|');
    for (const row of approvedRows) {
      lines.push(
        `| ${row.number} | ${row.approved} | ${row.dbName} | ${row.status} | ${row.note ?? ''} |`,
      );
    }
    lines.push('');
    lines.push('## Active Catalog Data Completeness');
    lines.push('');
    lines.push(`- Active nutrition complete: **${report.coverage.activeNutritionComplete}/${active.length}**`);
    lines.push(`  - Incomplete: ${compactList(report.coverage.activeNutritionIncomplete)}`);
    lines.push(`- Active prices complete (direct or recipe-derived): **${report.coverage.activePriceComplete}/${active.length}**`);
    lines.push(`  - Incomplete: ${compactList(report.coverage.activePriceIncomplete)}`);
    lines.push(`- Active default edible portion complete: **${report.coverage.activePortionComplete}/${active.length}**`);
    lines.push(`  - Incomplete: ${compactList(report.coverage.activePortionIncomplete)}`);
    lines.push(`- Classified foods missing nutrition/price/portion/suitability: **${classifiedNutritionIncomplete.length}/${classifiedPriceIncomplete.length}/${classifiedPortionIncomplete.length}/${classifiedSuitabilityMissing.length}**`);
    lines.push('');
    lines.push('## Production-Eligible Foods');
    lines.push('');
    lines.push('`Strict production-eligible` requires complete macro + micronutrient data, a complete price and a default edible portion. The composer can also return structurally complete foods that have partial optional micronutrients; those are listed separately with their missing nutrient keys and are flagged as partial nutrition data in every suggestion.');
    lines.push('');
    lines.push(`### Mains (${activeEligibleMains.length})`);
    lines.push('');
    for (const food of activeEligibleMains) lines.push(`- ${food.name}`);
    lines.push('');
    lines.push(`### Simple add-ons (${activeEligibleAddons.length})`);
    lines.push('');
    for (const food of activeEligibleAddons) lines.push(`- ${food.name}`);
    lines.push('');
    lines.push(`### Composer-eligible but not strictly nutrient-complete (${report.composerEligible.partialNutritionOnly.length})`);
    lines.push('');
    if (report.composerEligible.partialNutritionOnly.length === 0) lines.push('- None');
    for (const row of report.composerEligible.partialNutritionOnly) {
      lines.push(
        `- ${row.name} - role=${row.role}, missing/unknown nutrient values: ${row.incompleteNutrients.join(', ') || 'unspecified'}`,
      );
    }
    lines.push('');
    const notComposerEligibleClassified = notEligibleClassified.filter(
      (food) => !composerEligible.get(food.id),
    );
    lines.push(`### Active classified but not even composer-eligible (${notComposerEligibleClassified.length})`);
    lines.push('');
    if (notComposerEligibleClassified.length === 0) lines.push('- None');
    for (const food of notComposerEligibleClassified) {
      lines.push(
        `- ${food.name} - role=${food.menu_role}, nutrition=${nutrition.get(food.id) ? 'ok' : 'missing'}, price=${prices.get(food.id) ? 'ok' : 'missing'}, portion=${portions.get(food.id) ? 'ok' : 'missing'}, recipe=${food.recipe ? 'yes' : 'no'}`,
      );
    }
    lines.push('');
    lines.push('## Additional Active Verified Mains Outside the Approved 27');
    lines.push('');
    for (const row of report.additionalVerifiedMainsOutsideApproved27) {
      lines.push(`- ${row.name} — ${row.productionEligible ? 'production-eligible' : 'not eligible'}`);
    }
    lines.push('');
    lines.push('## Inactive Main-Prepared Records (never recommended)');
    lines.push('');
    lines.push(`- With complete recipe data awaiting activation review (${draftWithRecipe.length}): ${compactList(draftWithRecipe.map((food) => food.name), 20)}`);
    lines.push(`- Drafts missing recipe/nutrition/portion/price data (${draftWithoutRecipe.length}): ${compactList(draftWithoutRecipe.map((food) => food.name), 30)}`);
    lines.push('');
    lines.push(`## Inactive Drinkables (disabled) (${inactiveDrinkables.length})`);
    lines.push('');
    for (const row of report.inactiveDrinkables) {
      lines.push(`- ${row.name} — nutrition=${row.nutritionComplete ? 'ok' : 'missing'}, price=${row.priceComplete ? 'ok' : 'missing'}, portion=${row.portionComplete ? 'ok' : 'missing'}`);
    }
    lines.push('');

    const output = lines.join('\n');
    console.log(output);
    if (jsonPath) fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2), 'utf8');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack || error.message : error);
  process.exit(1);
});
