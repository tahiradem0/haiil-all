// Database adapter for the pure recipe nutrition engine.
//
// Reads the V3 three-level schema (foods, per-100g macros/micros, named
// nutrient sources, portions, region prices, recipes/ingredients/steps) into
// engine inputs, and persists calculated per-100g values, per-serving summary,
// derived allergens/tags and recipe cost back to the database.

import {
  CORE_MACRO_KEYS,
  MACRO_KEYS,
  MICRO_KEYS,
  type CalculatedFood,
  type CatalogCalculation,
  type CatalogInput,
  type FoodDefinition,
  type FoodType,
  type MacroValues,
  type MicroValues,
  type NutrientSources,
  type PortionType,
  type RecipeIngredientInput,
  type RecipeStepInput,
  type WeightBasis,
} from './recipe-nutrition.engine';

const DERIVED_VERIFIED_TAGS = new Set([
  'vegan',
  'fasting_friendly',
  'gluten_free',
]);

function mapMacros(row: any): Partial<Record<(typeof MACRO_KEYS)[number], number | null>> | null {
  if (!row) return null;
  const values: Partial<Record<(typeof MACRO_KEYS)[number], number | null>> = {};
  for (const key of MACRO_KEYS) {
    const value = row[key];
    values[key] = value === null || value === undefined ? null : Number(value);
  }
  return values;
}

function mapMicros(row: any): Partial<Record<(typeof MICRO_KEYS)[number], number | null>> | null {
  if (!row) return null;
  const values: Partial<Record<(typeof MICRO_KEYS)[number], number | null>> = {};
  for (const key of MICRO_KEYS) {
    const value = row[key];
    values[key] = value === null || value === undefined ? null : Number(value);
  }
  return values;
}

function mapSources(rows: any[] | undefined): NutrientSources {
  const sources: NutrientSources = {};
  for (const row of rows ?? []) {
    const source = {
      name: String(row.source_name ?? ''),
      ref: row.source_ref ?? null,
      date: row.source_date ?? null,
    };
    if (row.nutrient_group === 'macros') sources.macros = source;
    if (row.nutrient_group === 'micros') sources.micros = source;
  }
  return sources;
}

function mapRecipe(food: any): FoodDefinition['recipe'] {
  const recipe = food.recipes;
  if (!recipe) return null;
  const ingredients: RecipeIngredientInput[] = (recipe.recipe_ingredients ?? []).map(
    (line: any) => ({
      ref: line.food_id,
      quantity: Number(line.quantity),
      unit: line.unit,
      grams_equivalent: Number(line.grams_equivalent),
      weight_basis: (line.weight_basis ?? 'edible') as WeightBasis,
      role: line.role ?? undefined,
    }),
  );
  const steps: RecipeStepInput[] = (recipe.recipe_steps ?? []).map((step: any) => ({
    step_number: Number(step.step_number),
    instruction: step.instruction,
    instruction_am: step.instruction_am ?? null,
    duration_minutes:
      step.duration_minutes === null || step.duration_minutes === undefined
        ? null
        : Number(step.duration_minutes),
  }));
  return {
    servings: Number(recipe.servings),
    final_weight_g:
      recipe.final_weight_g === null || recipe.final_weight_g === undefined
        ? null
        : Number(recipe.final_weight_g),
    prep_time_min:
      recipe.prep_time_min === null || recipe.prep_time_min === undefined
        ? null
        : Number(recipe.prep_time_min),
    cook_time_min:
      recipe.cook_time_min === null || recipe.cook_time_min === undefined
        ? null
        : Number(recipe.cook_time_min),
    ingredients,
    steps,
  };
}

export interface LoadNutritionCatalogOptions {
  /**
   * Include only active foods plus the recipe-reference closure they depend on.
   * Inactive draft records are then never validated or recommended.
   */
  activeOnly?: boolean;
}

export async function loadNutritionCatalog(
  prisma: any,
  region?: string | null,
  options: LoadNutritionCatalogOptions = {},
): Promise<CatalogInput> {
  const rows = await prisma.foods.findMany({
    include: {
      food_categories: true,
      food_macronutrients: true,
      food_micronutrients: true,
      food_nutrient_sources: true,
      food_portions: true,
      food_prices: true,
      food_allergens: { include: { allergens: true } },
      food_tag_map: { include: { food_tags: true } },
      recipes: {
        include: {
          recipe_ingredients: true,
          recipe_steps: { orderBy: { step_number: 'asc' } },
        },
      },
    },
    orderBy: { name: 'asc' },
  });

  const pairingRows: any[] = await prisma.food_pairing_rules
    .findMany()
    .catch(() => []);
  const suitabilityRows: any[] = await prisma.food_meal_suitability
    .findMany({ include: { meal_types: true } })
    .catch(() => []);
  const suitabilityByFood = new Map<string, Record<string, number>>();
  for (const row of suitabilityRows) {
    const period = String(row.meal_types?.name ?? '').trim().toLowerCase();
    const score = Number(row.suitability_score);
    if (!period || !Number.isFinite(score) || score <= 0) continue;
    const key = String(row.food_id);
    const scores = suitabilityByFood.get(key) ?? {};
    scores[period] = score;
    suitabilityByFood.set(key, scores);
  }
  const rulesByFood = new Map<string, NonNullable<FoodDefinition['pairing_rules']>>();
  for (const rule of pairingRows) {
    const key = String(rule.food_id);
    const list = rulesByFood.get(key) ?? [];
    list.push({
      rule_type: rule.rule_type,
      related_food_id: rule.related_food_id ?? null,
      related_category_id: rule.related_category_id ?? null,
      meal_period: rule.meal_period ?? null,
      source: rule.source ?? null,
    });
    rulesByFood.set(key, list);
  }

  const foods: FoodDefinition[] = rows.map((food: any) => ({
    id: food.food_id,
    name: food.name,
    name_am: food.name_am ?? null,
    category: food.food_categories?.name ?? null,
    category_id: food.category_id ?? food.food_categories?.category_id ?? null,
    description: food.description ?? null,
    description_am: food.description_am ?? null,
    image_url: food.image_url ?? null,
    food_type: food.food_type as FoodType,
    is_active: Boolean(food.is_active),
    is_recipe: Boolean(food.is_recipe),
    meal_type: food.meal_type ?? null,
    meal_suitability: suitabilityByFood.get(String(food.food_id)) ?? null,
    vehicle_type: food.vehicle_type ?? null,
    menu_role: food.menu_role ?? null,
    preparation_type: food.preparation_type ?? null,
    requires_cooking: food.requires_cooking ?? null,
    serving_unit: food.serving_unit ?? null,
    serving_volume_ml:
      food.serving_volume_ml === null || food.serving_volume_ml === undefined
        ? null
        : Number(food.serving_volume_ml),
    meal_replacement_allowed: food.meal_replacement_allowed ?? null,
    max_per_week: food.max_per_week ?? null,
    macros_per_100g: mapMacros(food.food_macronutrients),
    micros_per_100g: mapMicros(food.food_micronutrients),
    sources: mapSources(food.food_nutrient_sources),
    allergens: (food.food_allergens ?? []).map((item: any) => item.allergens.name),
    tags: (food.food_tag_map ?? []).map((item: any) => item.food_tags.name),
    verified_tags: (food.food_tag_map ?? [])
      .filter((item: any) => item.is_verified === true)
      .map((item: any) => item.food_tags.name),
    portions: (food.food_portions ?? []).map((portion: any) => ({
      portion_name: portion.portion_name,
      grams_equivalent: Number(portion.grams_equivalent),
      portion_type: portion.portion_type as PortionType,
      pair_key: portion.pair_key ?? undefined,
      is_default: Boolean(portion.is_default),
    })),
    prices: (food.food_prices ?? []).map((price: any) => ({
      region: price.region,
      avg_price_per_kg:
        price.avg_price_per_kg === null || price.avg_price_per_kg === undefined
          ? null
          : Number(price.avg_price_per_kg),
      min_price_per_kg:
        price.min_price_per_kg === null || price.min_price_per_kg === undefined
          ? null
          : Number(price.min_price_per_kg),
      max_price_per_kg:
        price.max_price_per_kg === null || price.max_price_per_kg === undefined
          ? null
          : Number(price.max_price_per_kg),
      source: price.source ?? null,
      last_updated:
        price.last_updated instanceof Date
          ? price.last_updated.toISOString().slice(0, 10)
          : price.last_updated ?? null,
    })),
    cooked_yield_factor:
      food.cooked_yield_factor === null || food.cooked_yield_factor === undefined
        ? null
        : Number(food.cooked_yield_factor),
    cooked_yield_source: food.cooked_yield_source ?? null,
    recipe: mapRecipe(food),
    pairing_rules: rulesByFood.get(String(food.food_id)) ?? [],
  }));

  if (!options.activeOnly) {
    return { foods, region: region ?? null };
  }

  const byId = new Map(foods.map((food) => [food.id, food]));
  const included = new Set(foods.filter((food) => food.is_active).map((food) => food.id));
  const queue = [...included];
  while (queue.length > 0) {
    const food = byId.get(queue.pop()!);
    for (const line of food?.recipe?.ingredients ?? []) {
      if (!included.has(line.ref)) {
        const dependency = byId.get(line.ref);
        if (dependency) {
          included.add(line.ref);
          queue.push(line.ref);
        }
      }
    }
  }

  return {
    foods: foods.filter((food) => included.has(food.id)),
    region: region ?? null,
  };
}

function sqlPlaceholders(start: number, count: number): string {
  return Array.from({ length: count }, (_, index) => `$${start + index}`).join(', ');
}

function buildRecipePersistenceStatements(
  prisma: any,
  item: CalculatedFood,
  recipeId: string,
): any[] {
  const recipe = item.recipe!;
  const statements: any[] = [];

  const macroColumns = ['food_id', ...MACRO_KEYS];
  const macroValues = [
    item.id,
    ...MACRO_KEYS.map((key) => item.per_100g.macros[key] ?? null),
  ];
  statements.push(
    prisma.$executeRawUnsafe(
      `INSERT INTO food_macronutrients (${macroColumns.join(', ')})
       VALUES (${sqlPlaceholders(1, macroColumns.length)})
       ON CONFLICT (food_id) DO UPDATE SET ${MACRO_KEYS.map(
         (key) => `${key} = EXCLUDED.${key}`,
       ).join(', ')}`,
      ...macroValues,
    ),
  );

  const microColumns = ['food_id', ...MICRO_KEYS];
  const microValues = [
    item.id,
    ...MICRO_KEYS.map((key) => item.per_100g.micros[key] ?? null),
  ];
  statements.push(
    prisma.$executeRawUnsafe(
      `INSERT INTO food_micronutrients (${microColumns.join(', ')})
       VALUES (${sqlPlaceholders(1, microColumns.length)})
       ON CONFLICT (food_id) DO UPDATE SET ${MICRO_KEYS.map(
         (key) => `${key} = EXCLUDED.${key}`,
       ).join(', ')}`,
      ...microValues,
    ),
  );

  const summaryColumns = [
    'recipe_id',
    'calories_kcal',
    'protein_g',
    'carbs_g',
    'fat_g',
    'fiber_g',
    'sugar_g',
    'sodium_mg',
  ];
  const summaryValues = [
    recipeId,
    recipe.summary.calories_kcal,
    recipe.summary.protein_g,
    recipe.summary.carbs_g,
    recipe.summary.fat_g,
    recipe.summary.fiber_g,
    recipe.summary.sugar_g,
    recipe.summary.sodium_mg,
  ];
  statements.push(
    prisma.$executeRawUnsafe(
      `INSERT INTO recipe_nutrition_summary (${summaryColumns.join(', ')})
       VALUES (${sqlPlaceholders(1, summaryColumns.length)})
       ON CONFLICT (recipe_id) DO UPDATE SET ${summaryColumns
         .slice(1)
         .map((key) => `${key} = EXCLUDED.${key}`)
         .join(', ')}`,
      ...summaryValues,
    ),
  );

  if (recipe.price) {
    statements.push(
      prisma.$executeRawUnsafe(
        `UPDATE recipes
         SET cost_per_serving_etb = $2,
             cost_total_etb = $3,
             cost_region = $4,
             cost_calculated_at = CURRENT_TIMESTAMP::timestamp(6)
         WHERE recipe_id = $1`,
        recipeId,
        recipe.price.per_serving_etb,
        recipe.price.total_etb,
        recipe.price.region,
      ),
    );
  }

  // Derived allergens for the recipe food.
  statements.push(
    prisma.$executeRawUnsafe(`DELETE FROM food_allergens WHERE food_id = $1`, item.id),
  );
  if (item.allergens.length > 0) {
    statements.push(
      prisma.$executeRawUnsafe(
        `INSERT INTO allergens (name)
         VALUES ${item.allergens.map((_, index) => `($${index + 1})`).join(', ')}
         ON CONFLICT (name) DO NOTHING`,
        ...item.allergens,
      ),
    );
    statements.push(
      prisma.$executeRawUnsafe(
        `INSERT INTO food_allergens (food_id, allergen_id)
         SELECT $1, allergen_id FROM allergens
         WHERE name IN (${sqlPlaceholders(2, item.allergens.length)})
         ON CONFLICT DO NOTHING`,
        item.id,
        ...item.allergens,
      ),
    );
  }

  // Sync derived verified and color tags for recipe foods.
  const desiredTags = new Map<string, boolean>();
  for (const name of item.verified_tags) desiredTags.set(name, true);
  for (const name of item.color_tags) {
    if (!desiredTags.has(name)) desiredTags.set(name, false);
  }
  // Never leave a stale verified claim on a derived tag if an ingredient
  // stopped qualifying for it; desired verified tags are restored below.
  const derivedNames = [...DERIVED_VERIFIED_TAGS]
    .map((name) => `'${name.replace(/'/g, "''")}'`)
    .join(', ');
  statements.push(
    prisma.$executeRawUnsafe(
      `UPDATE food_tag_map m
       SET is_verified = false, verified_source = NULL, verified_at = NULL
       FROM food_tags t
       WHERE m.tag_id = t.tag_id
         AND m.food_id = $1
         AND t.name IN (${derivedNames})`,
      item.id,
    ),
  );

  if (desiredTags.size > 0) {
    const tags = [...desiredTags.entries()].map(([name, verified]) => ({
      name,
      verified,
    }));
    statements.push(
      prisma.$executeRawUnsafe(
        `INSERT INTO food_tags (name)
         VALUES ${tags.map((_, index) => `($${index + 1})`).join(', ')}
         ON CONFLICT (name) DO NOTHING`,
        ...tags.map((tag) => tag.name),
      ),
    );

    const valueRows = tags
      .map(
        (_, index) =>
          `($${2 + index * 2}::boolean, $${3 + index * 2}::text)`,
      )
      .join(', ');
    const tagParams: unknown[] = [item.id];
    for (const tag of tags) tagParams.push(tag.verified, tag.name);
    statements.push(
      prisma.$executeRawUnsafe(
        `INSERT INTO food_tag_map
           (food_id, tag_id, is_verified, verified_source, verified_at)
         SELECT $1, t.tag_id, v.is_verified,
                CASE WHEN v.is_verified THEN 'calculation' ELSE NULL END,
                CASE WHEN v.is_verified
                  THEN CURRENT_TIMESTAMP::timestamp(6) ELSE NULL END
         FROM (VALUES ${valueRows}) AS v(is_verified, name)
         JOIN food_tags t ON t.name = v.name
         ON CONFLICT (food_id, tag_id) DO UPDATE SET
           is_verified = EXCLUDED.is_verified,
           verified_source = EXCLUDED.verified_source,
           verified_at = EXCLUDED.verified_at`,
        ...tagParams,
      ),
    );
  }

  return statements;
}

export interface PersistCalculationResult {
  saved_food_ids: string[];
  skipped_food_ids: string[];
}

/**
 * Persists calculated recipe values:
 *  - food_macronutrients / food_micronutrients = recipe per 100 g
 *  - recipe_nutrition_summary = per-serving totals
 *  - recipes cost fields when a region price was calculated
 *  - derived allergens and verified/color tags for recipe foods
 */
export async function persistNutritionCalculation(
  prisma: any,
  calculation: CatalogCalculation,
): Promise<PersistCalculationResult> {
  const recipeItems = calculation.order
    .map((id) => calculation.items[id])
    .filter((item) => item.recipe !== null);
  const recipeRows = await prisma.recipes.findMany({
    where: { food_id: { in: recipeItems.map((item) => item.id) } },
    select: { recipe_id: true, food_id: true },
  });
  const recipeIdByFood = new Map<string, string>(
    recipeRows.map((row: any) => [row.food_id, row.recipe_id]),
  );

  const saved: string[] = [];
  const skipped: string[] = [];

  // Persist one recipe per batched transaction. Remote/serverless databases
  // (e.g. Neon) charge ~250 ms per round trip, so issuing one Prisma query per
  // allergen/tag made a recipe take minutes and let the connection drop.
  // These statements use the same schema but batch the whole recipe into one
  // transaction; each attempt is atomic and idempotent, so retry on a fresh
  // connection if the serverless link drops mid-run.
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  for (const item of recipeItems) {
    const recipe = item.recipe!;
    const recipeId = recipeIdByFood.get(item.id);
    if (!recipeId) {
      skipped.push(item.id);
      continue;
    }

    const attempts = 5;
    for (let attempt = 1; ; attempt++) {
      try {
        await prisma.$transaction(
          buildRecipePersistenceStatements(prisma, item, recipeId),
          { timeout: 60_000, maxWait: 20_000 },
        );
        break;
      } catch (error) {
        if (attempt >= attempts) throw error;
        await sleep(attempt * 1500);
      }
    }
    saved.push(item.id);
  }

  return { saved_food_ids: saved, skipped_food_ids: skipped };
}

/** Validate that a recipe has required core macros for all leaves before saving. */
export function assertCoreMacrosPresent(value: MacroValues, label: string): void {
  for (const key of CORE_MACRO_KEYS) {
    if (value[key] === null || value[key] === undefined) {
      throw new Error(`${label} is missing required macro ${key}`);
    }
  }
}
