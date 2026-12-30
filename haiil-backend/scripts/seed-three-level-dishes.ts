// Idempotent seed for the approved three-level mini-catalog:
//   new ingredients -> 4 prepared bases -> 3 dishes.
//
// Dry-run by default. Pass --write to seed/update ONLY the records defined in
// scripts/data/three-level-dishes.ts. Existing catalog records are never
// deleted or overwritten.
//
// The script adds a `seed:three-level-v1/<key>` marker to each owned row's
// food_nutrient_sources.source_ref. A target name that already exists without
// this marker is treated as a foreign catalog record and aborts the run.
//
// After --write, run the existing calculation engine through:
//   npm run nutrition:calculate:three-level -- --write
import 'dotenv/config';
import { Client } from 'pg';
import {
  CALC_SOURCE,
  FINAL_WEIGHT_SOURCE,
  PRICE_SOURCE,
  REGION,
  SEED_MARKER_PREFIX,
  SOURCE_DATE,
  TAG_SOURCE,
  newIngredients,
  newRecipeFoods,
  type IngredientSeed,
  type PortionSpec,
  type RecipeFoodSeed,
} from './data/three-level-dishes';

const WRITE = process.argv.includes('--write');
const VERIFIED_AT_SQL = "TIMESTAMP '2026-12-30 00:00:00'";

type ExistingFoodRow = {
  food_id: string;
  name: string;
  food_type: string;
  is_active: boolean;
  is_recipe: boolean;
};

function seedMarker(key: string): string {
  return `${SEED_MARKER_PREFIX}${key}`;
}

function markedRef(base: string, key: string): string {
  return `${base}; ${seedMarker(key)}`;
}

function assertMaxLength(label: string, value: string, max: number): void {
  if (value.length > max) {
    throw new Error(
      `${label} is ${value.length} characters (max ${max}): ${JSON.stringify(value)}`,
    );
  }
}

function validatePortion(label: string, portion: PortionSpec): void {
  if (!portion.name.trim() || !portion.nameAm.trim()) {
    throw new Error(`${label}: portion name/nameAm must be non-empty`);
  }
  assertMaxLength(`${label} portion name`, portion.name, 80);
  assertMaxLength(`${label} portion nameAm`, portion.nameAm, 80);
  if (portion.pairKey) assertMaxLength(`${label} portion pairKey`, portion.pairKey, 80);
  if (!['edible', 'as_bought', 'cooked'].includes(portion.type)) {
    throw new Error(`${label}: invalid portion type ${String(portion.type)}`);
  }
  if (!Number.isFinite(portion.grams) || portion.grams <= 0) {
    throw new Error(`${label}: portion grams must be positive`);
  }
}

function validateSeedData(): void {
  const allKeys = new Set<string>();
  const allNames = new Set<string>();
  const ingredientNames = new Set<string>();

  for (const item of newIngredients) {
    if (allKeys.has(item.key)) throw new Error(`Duplicate seed key "${item.key}"`);
    if (allNames.has(item.name)) throw new Error(`Duplicate seed name "${item.name}"`);
    allKeys.add(item.key);
    allNames.add(item.name);
    ingredientNames.add(item.name);

    for (const key of ['calories_kcal', 'protein_g', 'carbs_g', 'fat_g'] as const) {
      const value = item.macros[key];
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        throw new Error(`${item.name}: invalid required macro ${key}`);
      }
    }
    for (const [key, value] of Object.entries(item.macros)) {
      if (value !== null && (typeof value !== 'number' || !Number.isFinite(value) || value < 0)) {
        throw new Error(`${item.name}: invalid macro ${key}`);
      }
    }
    for (const [key, value] of Object.entries(item.micros)) {
      if (value !== null && (typeof value !== 'number' || !Number.isFinite(value) || value < 0)) {
        throw new Error(`${item.name}: invalid micro ${key}`);
      }
    }
    if (!item.portions.some((p) => p.type === 'edible')) {
      throw new Error(`${item.name}: an edible portion is required`);
    }
    if (!item.portions.some((p) => p.type === 'as_bought')) {
      throw new Error(`${item.name}: an as_bought portion is required for pricing`);
    }
    for (const portion of item.portions) validatePortion(item.name, portion);

    assertMaxLength(`${item.name} food name`, item.name, 120);
    assertMaxLength(`${item.name} nameAm`, item.nameAm, 120);
    assertMaxLength(`${item.name} category`, item.category, 100);
    assertMaxLength(`${item.name} sourceName`, item.sourceName, 200);
    assertMaxLength(
      `${item.name} sourceRef + marker`,
      markedRef(item.sourceRef, item.key),
      200,
    );
    assertMaxLength(`${item.name} sourceDate`, item.sourceDate, 100);
    if (!Number.isFinite(item.pricePerKg) || item.pricePerKg < 0) {
      throw new Error(`${item.name}: invalid price per kg`);
    }
    for (const allergen of item.allergens ?? []) {
      assertMaxLength(`${item.name} allergen`, allergen, 80);
    }
    for (const tag of [...item.verifiedTags, ...item.colorTags]) {
      assertMaxLength(`${item.name} tag`, tag, 80);
    }
  }

  const availableRefs = new Set<string>(ingredientNames);
  const plannedNames = new Set<string>([
    ...ingredientNames,
    ...newRecipeFoods.map((item) => item.name),
  ]);

  for (const item of newRecipeFoods) {
    if (allKeys.has(item.key)) throw new Error(`Duplicate seed key "${item.key}"`);
    if (allNames.has(item.name)) throw new Error(`Duplicate seed name "${item.name}"`);
    allKeys.add(item.key);
    allNames.add(item.name);
    if (item.isActive !== false) {
      throw new Error(`${item.name}: new prepared bases and dishes must start inactive`);
    }
    if (!['prepared_food', 'dish'].includes(item.foodType)) {
      throw new Error(`${item.name}: invalid recipe food_type ${item.foodType}`);
    }
    if (!Number.isFinite(item.finalWeightG) || item.finalWeightG <= 0) {
      throw new Error(`${item.name}: finalWeightG must be positive`);
    }
    if (!Number.isFinite(item.servings) || item.servings <= 0) {
      throw new Error(`${item.name}: servings must be positive`);
    }
    assertMaxLength(`${item.name} food name`, item.name, 120);
    assertMaxLength(`${item.name} nameAm`, item.nameAm, 120);
    assertMaxLength(`${item.name} category`, item.category, 100);
    assertMaxLength(`${item.name} meal type`, item.mealType, 20);
    assertMaxLength(`${item.name} difficulty`, item.difficulty, 10);
    assertMaxLength(`${item.name} finalWeightSource`, item.finalWeightSource, 1000);
    assertMaxLength(
      `${item.name} calc sourceRef + marker`,
      markedRef(CALC_SOURCE.ref, item.key),
      200,
    );
    for (const portion of item.portions) validatePortion(item.name, portion);
    if (!item.lines.length) throw new Error(`${item.name}: recipe has no ingredient lines`);
    for (const line of item.lines) {
      if (plannedNames.has(line.refName) && !availableRefs.has(line.refName)) {
        throw new Error(
          `${item.name}: unknown or forward ingredient reference "${line.refName}"`,
        );
      }
      if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
        throw new Error(`${item.name}: invalid quantity for "${line.refName}"`);
      }
      if (!Number.isFinite(line.gramsEquivalent) || line.gramsEquivalent <= 0) {
        throw new Error(`${item.name}: invalid grams for "${line.refName}"`);
      }
      assertMaxLength(`${item.name} line unit`, line.unit, 20);
      if (line.role) assertMaxLength(`${item.name} line role`, line.role, 20);
    }
    if (!item.steps.length) throw new Error(`${item.name}: recipe has no steps`);
    for (const step of item.steps) {
      if (!step.instruction.trim() || !step.instructionAm.trim()) {
        throw new Error(`${item.name}: both English and Amharic step text are required`);
      }
      if (
        step.durationMinutes !== undefined &&
        step.durationMinutes !== null &&
        (!Number.isFinite(step.durationMinutes) || step.durationMinutes < 0)
      ) {
        throw new Error(`${item.name}: invalid step duration`);
      }
    }
    availableRefs.add(item.name);
  }

  for (const item of newRecipeFoods) {
    if (item.finalWeightSource !== FINAL_WEIGHT_SOURCE) {
      // Keep the explicit estimate label on every new recipe.
      throw new Error(`${item.name}: finalWeightSource must keep the estimate label`);
    }
  }
}

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required');
  }
  validateSeedData();

  const allManifestNames = [
    ...newIngredients.map((item) => item.name),
    ...newRecipeFoods.map((item) => item.name),
  ];
  const referencedNames = new Set<string>();
  for (const item of newRecipeFoods) {
    for (const line of item.lines) referencedNames.add(line.refName);
  }
  const lookupNames = [...new Set([...allManifestNames, ...referencedNames])];

  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();

  try {
    await client.query('BEGIN');

    // 1. Resolve existing foods by exact name. Never mutate duplicates/foreign rows.
    const existingRes = await client.query(
      `SELECT food_id, name, food_type, is_active, is_recipe
       FROM public.foods
       WHERE name = ANY($1::text[])
       ORDER BY name`,
      [lookupNames],
    );
    const existingByName = new Map<string, ExistingFoodRow[]>();
    for (const row of existingRes.rows as ExistingFoodRow[]) {
      const list = existingByName.get(row.name) ?? [];
      list.push(row);
      existingByName.set(row.name, list);
    }
    for (const [name, rows] of existingByName) {
      if (rows.length > 1) {
        throw new Error(`Ambiguous existing catalog: ${rows.length} foods named "${name}"`);
      }
    }

    const manifestRows = new Map<string, ExistingFoodRow>();
    const actionByKey = new Map<string, 'create' | 'update-owned'>();

    const allManifest = [
      ...newIngredients.map((item) => ({ key: item.key, name: item.name, expectedType: 'ingredient' })),
      ...newRecipeFoods.map((item) => ({
        key: item.key,
        name: item.name,
        expectedType: item.foodType,
      })),
    ];
    for (const item of allManifest) {
      const existing = existingByName.get(item.name)?.[0];
      if (!existing) {
        actionByKey.set(item.key, 'create');
        continue;
      }
      if (existing.food_type !== item.expectedType) {
        throw new Error(
          `Existing food "${item.name}" has type "${existing.food_type}" (expected "${item.expectedType}"); refusing to overwrite`,
        );
      }
      const sources = await client.query(
        `SELECT source_ref FROM public.food_nutrient_sources WHERE food_id = $1`,
        [existing.food_id],
      );
      const owned = sources.rows.some(
        (row: { source_ref: string | null }) =>
          typeof row.source_ref === 'string' &&
          row.source_ref.includes(seedMarker(item.key)),
      );
      if (!owned) {
        throw new Error(
          `Existing food "${item.name}" (${existing.food_id}) is not owned by this seed; refusing to overwrite`,
        );
      }
      manifestRows.set(item.name, existing);
      actionByKey.set(item.key, 'update-owned');
    }

    // 2. Validate existing referenced ingredients (all non-manifest line refs).
    const existingRefNames = [...referencedNames].filter(
      (name) => !allManifestNames.includes(name),
    );
    for (const name of existingRefNames) {
      const row = existingByName.get(name)?.[0];
      if (!row) {
        throw new Error(`Referenced existing food "${name}" was not found`);
      }
      if (row.food_type !== 'ingredient') {
        throw new Error(
          `Referenced existing food "${name}" is type "${row.food_type}", expected ingredient`,
        );
      }
      if (!row.is_active) {
        throw new Error(`Referenced existing ingredient "${name}" is inactive`);
      }
    }

    if (existingRefNames.length > 0) {
      const ids = existingRefNames.map((name) => existingByName.get(name)![0].food_id);
      const macros = await client.query(
        `SELECT food_id, calories_kcal, protein_g, carbs_g, fat_g
         FROM public.food_macronutrients WHERE food_id = ANY($1::uuid[])`,
        [ids],
      );
      const micros = await client.query(
        `SELECT food_id FROM public.food_micronutrients WHERE food_id = ANY($1::uuid[])`,
        [ids],
      );
      const sources = await client.query(
        `SELECT food_id, nutrient_group, source_name
         FROM public.food_nutrient_sources WHERE food_id = ANY($1::uuid[])`,
        [ids],
      );
      const prices = await client.query(
        `SELECT food_id, avg_price_per_kg
         FROM public.food_prices WHERE food_id = ANY($1::uuid[]) AND region = $2`,
        [ids, REGION],
      );
      const portions = await client.query(
        `SELECT food_id, portion_type, grams_equivalent
         FROM public.food_portions WHERE food_id = ANY($1::uuid[])`,
        [ids],
      );
      const macroById = new Map(macros.rows.map((r: any) => [r.food_id, r]));
      const microIds = new Set(micros.rows.map((r: any) => r.food_id));
      const sourcesByFood = new Map<string, Set<string>>();
      for (const row of sources.rows as any[]) {
        const set = sourcesByFood.get(row.food_id) ?? new Set<string>();
        if (row.source_name) set.add(row.nutrient_group);
        sourcesByFood.set(row.food_id, set);
      }
      const priceById = new Map(prices.rows.map((r: any) => [r.food_id, r]));
      const portionsByFood = new Map<string, any[]>();
      for (const row of portions.rows as any[]) {
        const list = portionsByFood.get(row.food_id) ?? [];
        list.push(row);
        portionsByFood.set(row.food_id, list);
      }

      for (const name of existingRefNames) {
        const id = existingByName.get(name)![0].food_id;
        const macro = macroById.get(id);
        if (
          !macro ||
          ['calories_kcal', 'protein_g', 'carbs_g', 'fat_g'].some(
            (key) => macro[key] === null || macro[key] === undefined,
          )
        ) {
          throw new Error(`Existing ingredient "${name}" is missing required macros`);
        }
        if (!microIds.has(id)) {
          throw new Error(`Existing ingredient "${name}" is missing micronutrients`);
        }
        const sourceGroups = sourcesByFood.get(id) ?? new Set<string>();
        if (!sourceGroups.has('macros') || !sourceGroups.has('micros')) {
          throw new Error(`Existing ingredient "${name}" is missing nutrient sources`);
        }
        if (!priceById.has(id)) {
          throw new Error(`Existing ingredient "${name}" has no ${REGION} price`);
        }
        const list = portionsByFood.get(id) ?? [];
        if (
          !list.some((p) => p.portion_type === 'edible') ||
          !list.some((p) => p.portion_type === 'as_bought')
        ) {
          throw new Error(
            `Existing ingredient "${name}" needs edible+as_bought portions for pricing`,
          );
        }
      }
    }

    console.log(
      `Three-level seed ${WRITE ? 'WRITE' : 'DRY-RUN'} (region: ${REGION})`,
    );
    for (const item of newIngredients) {
      const action = actionByKey.get(item.key);
      console.log(
        `  ingredient [${action}] ${item.name} | ${item.pricePerKg} ETB/kg sample estimate | source=${markedRef(
          item.sourceRef,
          item.key,
        )}`,
      );
    }
    for (const item of newRecipeFoods) {
      const action = actionByKey.get(item.key);
      console.log(
        `  ${item.foodType} [${action}] ${item.name} | meal=${item.mealType} | active=false | final=${item.finalWeightG}g (estimated) | lines=${item.lines.length} | steps=${item.steps.length}`,
      );
    }
    console.log(
      `Validated ${existingRefNames.length} existing referenced ingredient(s): ${existingRefNames.join(', ')}`,
    );

    if (!WRITE) {
      await client.query('ROLLBACK');
      console.log('Dry run complete; no database changes were made. Pass --write to seed.');
      return;
    }

    // 3. Caches / helpers (write phase only).
    const categoryIds = new Map<string, string>();
    const ensureCategory = async (name: string): Promise<string> => {
      const cached = categoryIds.get(name);
      if (cached) return cached;
      const found = await client.query(
        'SELECT category_id FROM public.food_categories WHERE name = $1 LIMIT 1',
        [name],
      );
      let id: string;
      if (found.rows.length > 0) {
        id = found.rows[0].category_id;
      } else {
        const inserted = await client.query(
          'INSERT INTO public.food_categories (name, level) VALUES ($1, 1) RETURNING category_id',
          [name],
        );
        id = inserted.rows[0].category_id;
        console.log(`  created category "${name}"`);
      }
      categoryIds.set(name, id);
      return id;
    };

    const tagIds = new Map<string, string>();
    const ensureTag = async (name: string): Promise<string> => {
      const cached = tagIds.get(name);
      if (cached) return cached;
      const res = await client.query(
        `INSERT INTO public.food_tags (name) VALUES ($1)
         ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
         RETURNING tag_id`,
        [name],
      );
      const id = res.rows[0].tag_id;
      tagIds.set(name, id);
      return id;
    };

    const allergenIds = new Map<string, string>();
    const ensureAllergen = async (name: string): Promise<string> => {
      const cached = allergenIds.get(name);
      if (cached) return cached;
      const res = await client.query(
        `INSERT INTO public.allergens (name) VALUES ($1)
         ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
         RETURNING allergen_id`,
        [name],
      );
      const id = res.rows[0].allergen_id;
      allergenIds.set(name, id);
      return id;
    };

    const foodIdByName = new Map<string, string>();
    for (const [name, row] of existingByName) {
      if (row.length === 1 && !allManifestNames.includes(name)) {
        foodIdByName.set(name, row[0].food_id);
      }
    }

    const insertSources = async (
      foodId: string,
      key: string,
      sourceName: string,
      sourceRef: string,
      sourceDate: string,
    ) => {
      const ref = markedRef(sourceRef, key);
      assertMaxLength('sourceRef with marker', ref, 200);
      for (const group of ['macros', 'micros'] as const) {
        await client.query(
          `INSERT INTO public.food_nutrient_sources
             (food_id, nutrient_group, source_name, source_ref, source_date)
           VALUES ($1, $2, $3, $4, $5)`,
          [foodId, group, sourceName, ref, sourceDate],
        );
      }
    };

    const insertPortions = async (foodId: string, portions: PortionSpec[]) => {
      for (const portion of portions) {
        await client.query(
          `INSERT INTO public.food_portions
             (food_id, portion_name, portion_name_am, portion_type, pair_key,
              grams_equivalent, is_default)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            foodId,
            portion.name,
            portion.nameAm,
            portion.type,
            portion.pairKey ?? null,
            portion.grams,
            portion.isDefault === true,
          ],
        );
      }
    };

    // 4. Ingredients.
    const ownIngredientIds: string[] = [];
    for (const item of newIngredients as IngredientSeed[]) {
      const categoryId = await ensureCategory(item.category);
      const existing = manifestRows.get(item.name);
      let foodId: string;
      if (existing) {
        foodId = existing.food_id;
        await client.query(
          `UPDATE public.foods
           SET name = $2, name_am = $3, description = $4, description_am = $5,
               food_culture = 'ethiopian', food_type = 'ingredient',
               category_id = $6, is_recipe = false, is_active = true,
               meal_type = 'any', cooked_yield_factor = NULL,
               cooked_yield_source = NULL
           WHERE food_id = $1`,
          [
            foodId,
            item.name,
            item.nameAm,
            item.description,
            item.descriptionAm,
            categoryId,
          ],
        );
      } else {
        const inserted = await client.query(
          `INSERT INTO public.foods
             (name, name_am, description, description_am, food_culture, food_type,
              category_id, is_recipe, is_active, meal_type)
           VALUES ($1, $2, $3, $4, 'ethiopian', 'ingredient', $5, false, true, 'any')
           RETURNING food_id`,
          [
            item.name,
            item.nameAm,
            item.description,
            item.descriptionAm,
            categoryId,
          ],
        );
        foodId = inserted.rows[0].food_id;
      }
      ownIngredientIds.push(foodId);
      foodIdByName.set(item.name, foodId);

      // Owned child rows are replaced as a set for deterministic reruns.
      await client.query('DELETE FROM public.food_macronutrients WHERE food_id = $1', [foodId]);
      await client.query('DELETE FROM public.food_micronutrients WHERE food_id = $1', [foodId]);
      await client.query('DELETE FROM public.food_nutrient_sources WHERE food_id = $1', [foodId]);
      await client.query('DELETE FROM public.food_portions WHERE food_id = $1', [foodId]);
      await client.query('DELETE FROM public.food_prices WHERE food_id = $1', [foodId]);
      await client.query('DELETE FROM public.food_allergens WHERE food_id = $1', [foodId]);
      await client.query('DELETE FROM public.food_tag_map WHERE food_id = $1', [foodId]);

      await client.query(
        `INSERT INTO public.food_macronutrients
           (food_id, calories_kcal, protein_g, carbs_g, fat_g, fiber_g, sugar_g,
            saturated_fat_g, trans_fat_g, cholesterol_mg)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          foodId,
          item.macros.calories_kcal,
          item.macros.protein_g,
          item.macros.carbs_g,
          item.macros.fat_g,
          item.macros.fiber_g,
          item.macros.sugar_g,
          item.macros.saturated_fat_g,
          item.macros.trans_fat_g,
          item.macros.cholesterol_mg,
        ],
      );
      await client.query(
        `INSERT INTO public.food_micronutrients
           (food_id, sodium_mg, potassium_mg, calcium_mg, iron_mg, magnesium_mg,
            zinc_mg, phosphorus_mg, vitamin_a_mcg, vitamin_c_mg, vitamin_d_iu,
            vitamin_b12_mcg, folate_mcg)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [
          foodId,
          item.micros.sodium_mg,
          item.micros.potassium_mg,
          item.micros.calcium_mg,
          item.micros.iron_mg,
          item.micros.magnesium_mg,
          item.micros.zinc_mg,
          item.micros.phosphorus_mg,
          item.micros.vitamin_a_mcg,
          item.micros.vitamin_c_mg,
          item.micros.vitamin_d_iu,
          item.micros.vitamin_b12_mcg,
          item.micros.folate_mcg,
        ],
      );

      await insertSources(
        foodId,
        item.key,
        item.sourceName,
        item.sourceRef,
        item.sourceDate,
      );
      await insertPortions(foodId, item.portions);

      await client.query(
        `INSERT INTO public.food_prices
           (food_id, region, avg_price_per_kg, source, last_updated)
         VALUES ($1, $2, $3, $4, $5::date)`,
        [foodId, REGION, item.pricePerKg, PRICE_SOURCE, SOURCE_DATE],
      );

      for (const allergen of item.allergens ?? []) {
        const allergenId = await ensureAllergen(allergen);
        await client.query(
          `INSERT INTO public.food_allergens (food_id, allergen_id)
           VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [foodId, allergenId],
        );
      }
      for (const tag of item.verifiedTags) {
        const tagId = await ensureTag(tag);
        await client.query(
          `INSERT INTO public.food_tag_map
             (food_id, tag_id, is_verified, verified_source, verified_at)
           VALUES ($1, $2, true, $3, ${VERIFIED_AT_SQL})`,
          [foodId, tagId, TAG_SOURCE],
        );
      }
      for (const tag of item.colorTags) {
        const tagId = await ensureTag(tag);
        await client.query(
          `INSERT INTO public.food_tag_map
             (food_id, tag_id, is_verified, verified_source, verified_at)
           VALUES ($1, $2, false, NULL, NULL)`,
          [foodId, tagId],
        );
      }
    }

    // 5. Prepared bases and dishes.
    const ownRecipeIds: string[] = [];
    for (const item of newRecipeFoods as RecipeFoodSeed[]) {
      const categoryId = await ensureCategory(item.category);
      const existing = manifestRows.get(item.name);
      let foodId: string;
      if (existing) {
        foodId = existing.food_id;
        await client.query(
          `UPDATE public.foods
           SET name = $2, name_am = $3, description = $4, description_am = $5,
               food_culture = 'ethiopian', food_type = $6, category_id = $7,
               is_recipe = true, is_active = false, meal_type = $8,
               cooked_yield_factor = NULL, cooked_yield_source = NULL
           WHERE food_id = $1`,
          [
            foodId,
            item.name,
            item.nameAm,
            item.description,
            item.descriptionAm,
            item.foodType,
            categoryId,
            item.mealType,
          ],
        );
      } else {
        const inserted = await client.query(
          `INSERT INTO public.foods
             (name, name_am, description, description_am, food_culture, food_type,
              category_id, is_recipe, is_active, meal_type)
           VALUES ($1, $2, $3, $4, 'ethiopian', $5, $6, true, false, $7)
           RETURNING food_id`,
          [
            item.name,
            item.nameAm,
            item.description,
            item.descriptionAm,
            item.foodType,
            categoryId,
            item.mealType,
          ],
        );
        foodId = inserted.rows[0].food_id;
      }
      ownRecipeIds.push(foodId);
      foodIdByName.set(item.name, foodId);

      // Structure rows owned by this seed are replaced; calculated nutrients
      // and recipe summary/cost/tags are owned by the calculation CLI.
      await client.query('DELETE FROM public.food_nutrient_sources WHERE food_id = $1', [foodId]);
      await client.query('DELETE FROM public.food_portions WHERE food_id = $1', [foodId]);
      await insertSources(
        foodId,
        item.key,
        CALC_SOURCE.name,
        CALC_SOURCE.ref,
        CALC_SOURCE.date,
      );
      await insertPortions(foodId, item.portions);

      const existingRecipe = await client.query(
        'SELECT recipe_id FROM public.recipes WHERE food_id = $1',
        [foodId],
      );
      let recipeId: string;
      if (existingRecipe.rows.length > 0) {
        recipeId = existingRecipe.rows[0].recipe_id;
        await client.query(
          `UPDATE public.recipes
           SET servings = $2, prep_time_min = $3, cook_time_min = $4,
               difficulty = $5, final_weight_g = $6, final_weight_source = $7
           WHERE recipe_id = $1`,
          [
            recipeId,
            item.servings,
            item.prepTimeMin,
            item.cookTimeMin,
            item.difficulty,
            item.finalWeightG,
            item.finalWeightSource,
          ],
        );
      } else {
        const insertedRecipe = await client.query(
          `INSERT INTO public.recipes
             (food_id, servings, prep_time_min, cook_time_min, difficulty,
              final_weight_g, final_weight_source)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING recipe_id`,
          [
            foodId,
            item.servings,
            item.prepTimeMin,
            item.cookTimeMin,
            item.difficulty,
            item.finalWeightG,
            item.finalWeightSource,
          ],
        );
        recipeId = insertedRecipe.rows[0].recipe_id;
      }

      await client.query('DELETE FROM public.recipe_ingredients WHERE recipe_id = $1', [recipeId]);
      await client.query('DELETE FROM public.recipe_steps WHERE recipe_id = $1', [recipeId]);

      for (const line of item.lines) {
        const refFoodId = foodIdByName.get(line.refName);
        if (!refFoodId) {
          throw new Error(
            `Unknown food reference "${line.refName}" while seeding "${item.name}"`,
          );
        }
        await client.query(
          `INSERT INTO public.recipe_ingredients
             (recipe_id, food_id, quantity, unit, grams_equivalent, weight_basis, role)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            recipeId,
            refFoodId,
            line.quantity,
            line.unit,
            line.gramsEquivalent,
            line.weightBasis,
            line.role ?? null,
          ],
        );
      }
      let stepNumber = 1;
      for (const step of item.steps) {
        await client.query(
          `INSERT INTO public.recipe_steps
             (recipe_id, step_number, instruction, instruction_am, duration_minutes)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            recipeId,
            stepNumber++,
            step.instruction,
            step.instructionAm,
            step.durationMinutes ?? null,
          ],
        );
      }
    }

    await client.query('COMMIT');
    console.log(
      `Committed ${ownIngredientIds.length} owned ingredient(s) and ${ownRecipeIds.length} owned recipe food(s).`,
    );
    console.log(
      'Next: npm run nutrition:calculate:three-level -- --write (or dry-run without --write first).',
    );
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
