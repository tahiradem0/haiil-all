-- HAIIL V3 three-level nutrition schema (ingredients -> foods -> dishes).
--
-- One-time archive + reset + schema upgrade:
--   1. Copies every current nutrition catalog table into schema `nutrition_legacy`
--      so old data remains available for later reference.
--   2. Truncates the old catalog tables in `public` (users, plans, orders and
--      other non-nutrition tables are NOT touched).
--   3. Applies the new columns/constraints needed by the calculation engine:
--      per-100 g data, nutrient sources, measured yields, final weights,
--      portion types, ingredient weight basis, Amharic steps and tag verification.
--
-- Safe to run repeatedly after the first run: the archive/truncate block only
-- runs while `nutrition_legacy.foods` does not exist yet.

BEGIN;

CREATE SCHEMA IF NOT EXISTS nutrition_legacy;

DO $$
DECLARE
  tbl text;
  archive_tables text[] := ARRAY[
    'foods',
    'food_macronutrients',
    'food_micronutrients',
    'food_portions',
    'food_prices',
    'food_categories',
    'food_tags',
    'food_tag_map',
    'allergens',
    'food_allergens',
    'food_interactions',
    'food_substitutions',
    'food_meal_suitability',
    'meal_types',
    'food_availability',
    'food_goal_scores',
    'food_macro_index',
    'food_quality_metrics',
    'food_usage_stats',
    'meal_combos',
    'meal_combo_items',
    'recipes',
    'recipe_ingredients',
    'recipe_nutrition_summary',
    'recipe_steps'
  ];
BEGIN
  IF to_regclass('nutrition_legacy.foods') IS NULL THEN
    FOREACH tbl IN ARRAY archive_tables LOOP
      IF to_regclass(format('public.%I', tbl)) IS NOT NULL THEN
        EXECUTE format(
          'CREATE TABLE nutrition_legacy.%I AS TABLE public.%I',
          tbl,
          tbl
        );
      END IF;
    END LOOP;

    CREATE TABLE nutrition_legacy._archive_manifest (
      table_name text PRIMARY KEY,
      row_count bigint NOT NULL,
      archived_at timestamptz NOT NULL DEFAULT now()
    );

    FOREACH tbl IN ARRAY archive_tables LOOP
      IF to_regclass(format('nutrition_legacy.%I', tbl)) IS NOT NULL THEN
        EXECUTE format(
          'INSERT INTO nutrition_legacy._archive_manifest (table_name, row_count)
           SELECT %L, count(*) FROM nutrition_legacy.%I',
          tbl,
          tbl
        );
      END IF;
    END LOOP;

    TRUNCATE TABLE
      meal_combo_items,
      meal_combos,
      recipe_steps,
      recipe_nutrition_summary,
      recipe_ingredients,
      recipes,
      food_usage_stats,
      food_quality_metrics,
      food_macro_index,
      food_goal_scores,
      food_availability,
      food_meal_suitability,
      food_substitutions,
      food_interactions,
      food_allergens,
      food_tag_map,
      food_prices,
      food_portions,
      food_micronutrients,
      food_macronutrients,
      foods,
      food_tags,
      allergens,
      meal_types,
      food_categories
      CASCADE;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- foods: three-level types, measured cooked yield, no invented defaults
-- ---------------------------------------------------------------------------
ALTER TABLE foods
  ADD COLUMN IF NOT EXISTS cooked_yield_factor DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS cooked_yield_source TEXT;

ALTER TABLE foods
  ALTER COLUMN food_type DROP DEFAULT,
  ALTER COLUMN food_type SET NOT NULL,
  ALTER COLUMN is_recipe SET DEFAULT false,
  ALTER COLUMN is_recipe SET NOT NULL,
  ALTER COLUMN is_active SET DEFAULT true,
  ALTER COLUMN is_active SET NOT NULL,
  ALTER COLUMN price_per_portion_etb DROP DEFAULT,
  ALTER COLUMN budget_tier DROP DEFAULT,
  ALTER COLUMN spice_level DROP DEFAULT,
  ALTER COLUMN vehicle_type DROP DEFAULT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'foods'::regclass AND conname = 'foods_food_type_check'
  ) THEN
    ALTER TABLE foods
      ADD CONSTRAINT foods_food_type_check
      CHECK (food_type IN ('ingredient', 'prepared_food', 'dish'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'foods'::regclass AND conname = 'foods_ingredient_no_recipe_check'
  ) THEN
    ALTER TABLE foods
      ADD CONSTRAINT foods_ingredient_no_recipe_check
      CHECK (food_type <> 'ingredient' OR is_recipe = false);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'foods'::regclass AND conname = 'foods_dish_is_recipe_check'
  ) THEN
    ALTER TABLE foods
      ADD CONSTRAINT foods_dish_is_recipe_check
      CHECK (food_type <> 'dish' OR is_recipe = true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'foods'::regclass AND conname = 'foods_cooked_yield_factor_check'
  ) THEN
    ALTER TABLE foods
      ADD CONSTRAINT foods_cooked_yield_factor_check
      CHECK (cooked_yield_factor IS NULL OR cooked_yield_factor > 0);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_foods_food_type ON foods (food_type);

-- ---------------------------------------------------------------------------
-- nutrient values are per 100 g; unknown is NULL, never 0 by default
-- ---------------------------------------------------------------------------
ALTER TABLE food_macronutrients
  ALTER COLUMN calories_kcal DROP DEFAULT,
  ALTER COLUMN protein_g DROP DEFAULT,
  ALTER COLUMN carbs_g DROP DEFAULT,
  ALTER COLUMN fat_g DROP DEFAULT,
  ALTER COLUMN fiber_g DROP DEFAULT,
  ALTER COLUMN sugar_g DROP DEFAULT,
  ALTER COLUMN saturated_fat_g DROP DEFAULT,
  ALTER COLUMN trans_fat_g DROP DEFAULT,
  ALTER COLUMN cholesterol_mg DROP DEFAULT;

ALTER TABLE food_micronutrients
  ALTER COLUMN sodium_mg DROP DEFAULT,
  ALTER COLUMN potassium_mg DROP DEFAULT,
  ALTER COLUMN calcium_mg DROP DEFAULT,
  ALTER COLUMN iron_mg DROP DEFAULT,
  ALTER COLUMN magnesium_mg DROP DEFAULT,
  ALTER COLUMN zinc_mg DROP DEFAULT,
  ALTER COLUMN phosphorus_mg DROP DEFAULT,
  ALTER COLUMN vitamin_a_mcg DROP DEFAULT,
  ALTER COLUMN vitamin_c_mg DROP DEFAULT,
  ALTER COLUMN vitamin_d_iu DROP DEFAULT,
  ALTER COLUMN vitamin_b12_mcg DROP DEFAULT,
  ALTER COLUMN folate_mcg DROP DEFAULT;

-- Named source for each nutrient group per food (USDA, EFCT, user data, ...)
CREATE TABLE IF NOT EXISTS food_nutrient_sources (
  source_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  food_id UUID NOT NULL REFERENCES foods(food_id) ON DELETE CASCADE,
  nutrient_group VARCHAR(20) NOT NULL,
  source_name VARCHAR(200) NOT NULL,
  source_ref VARCHAR(200),
  source_date VARCHAR(100),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT food_nutrient_sources_group_check
    CHECK (nutrient_group IN ('macros', 'micros')),
  CONSTRAINT food_nutrient_sources_name_check
    CHECK (btrim(source_name) <> ''),
  CONSTRAINT food_nutrient_sources_food_group_key
    UNIQUE (food_id, nutrient_group)
);

CREATE INDEX IF NOT EXISTS idx_food_nutrient_sources_food_id
  ON food_nutrient_sources (food_id);

-- ---------------------------------------------------------------------------
-- portions: every piece/spoon/cup has grams and an explicit type
-- ---------------------------------------------------------------------------
ALTER TABLE food_portions
  ADD COLUMN IF NOT EXISTS portion_name_am VARCHAR(80),
  ADD COLUMN IF NOT EXISTS portion_type VARCHAR(20),
  ADD COLUMN IF NOT EXISTS pair_key VARCHAR(80);

ALTER TABLE food_portions
  ALTER COLUMN food_id SET NOT NULL,
  ALTER COLUMN is_default SET DEFAULT false,
  ALTER COLUMN is_default SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'food_portions'::regclass AND conname = 'food_portions_portion_type_check'
  ) THEN
    ALTER TABLE food_portions
      ALTER COLUMN portion_type SET NOT NULL;
    ALTER TABLE food_portions
      ADD CONSTRAINT food_portions_portion_type_check
      CHECK (portion_type IN ('edible', 'as_bought', 'cooked'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'food_portions'::regclass AND conname = 'food_portions_grams_check'
  ) THEN
    ALTER TABLE food_portions
      ADD CONSTRAINT food_portions_grams_check
      CHECK (grams_equivalent > 0);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_food_portions_food_id ON food_portions (food_id);

-- ---------------------------------------------------------------------------
-- prices per region: unknown stays NULL / no row; source is recorded
-- ---------------------------------------------------------------------------
ALTER TABLE food_prices
  ADD COLUMN IF NOT EXISTS source TEXT;

ALTER TABLE food_prices
  ALTER COLUMN food_id SET NOT NULL,
  ALTER COLUMN region SET NOT NULL,
  ALTER COLUMN avg_price_per_kg DROP DEFAULT,
  ALTER COLUMN avg_price_per_kg SET NOT NULL,
  ALTER COLUMN last_updated DROP DEFAULT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'food_prices'::regclass AND conname = 'food_prices_amount_check'
  ) THEN
    ALTER TABLE food_prices
      ADD CONSTRAINT food_prices_amount_check
      CHECK (avg_price_per_kg >= 0);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS food_prices_food_id_region_key
  ON food_prices (food_id, region);

-- ---------------------------------------------------------------------------
-- recipes: measured final cooked weight is mandatory for calculation
-- ---------------------------------------------------------------------------
ALTER TABLE recipes
  ADD COLUMN IF NOT EXISTS final_weight_g DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS final_weight_source TEXT,
  ADD COLUMN IF NOT EXISTS cost_per_serving_etb DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS cost_total_etb DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS cost_region VARCHAR(100),
  ADD COLUMN IF NOT EXISTS cost_calculated_at TIMESTAMP;

ALTER TABLE recipes
  ALTER COLUMN food_id SET NOT NULL,
  ALTER COLUMN servings SET DEFAULT 1,
  ALTER COLUMN servings SET NOT NULL,
  ALTER COLUMN prep_time_min DROP DEFAULT,
  ALTER COLUMN cook_time_min DROP DEFAULT,
  ALTER COLUMN difficulty DROP DEFAULT,
  ALTER COLUMN final_weight_g SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'recipes'::regclass AND conname = 'recipes_final_weight_check'
  ) THEN
    ALTER TABLE recipes
      ADD CONSTRAINT recipes_final_weight_check
      CHECK (final_weight_g > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'recipes'::regclass AND conname = 'recipes_servings_check'
  ) THEN
    ALTER TABLE recipes
      ADD CONSTRAINT recipes_servings_check
      CHECK (servings > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'recipes'::regclass AND conname = 'recipes_cost_check'
  ) THEN
    ALTER TABLE recipes
      ADD CONSTRAINT recipes_cost_check
      CHECK (
        (cost_per_serving_etb IS NULL OR cost_per_serving_etb >= 0)
        AND (cost_total_etb IS NULL OR cost_total_etb >= 0)
      );
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- recipe ingredients: explicit grams, unit and weight basis
-- ---------------------------------------------------------------------------
ALTER TABLE recipe_ingredients
  ADD COLUMN IF NOT EXISTS weight_basis VARCHAR(20);

ALTER TABLE recipe_ingredients
  ALTER COLUMN recipe_id SET NOT NULL,
  ALTER COLUMN food_id SET NOT NULL,
  ALTER COLUMN unit SET NOT NULL,
  ALTER COLUMN grams_equivalent DROP DEFAULT,
  ALTER COLUMN grams_equivalent SET NOT NULL,
  ALTER COLUMN role DROP DEFAULT,
  ALTER COLUMN weight_basis SET DEFAULT 'edible',
  ALTER COLUMN weight_basis SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'recipe_ingredients'::regclass
      AND conname = 'recipe_ingredients_weight_basis_check'
  ) THEN
    ALTER TABLE recipe_ingredients
      ADD CONSTRAINT recipe_ingredients_weight_basis_check
      CHECK (weight_basis IN ('edible', 'as_bought', 'raw', 'cooked'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'recipe_ingredients'::regclass
      AND conname = 'recipe_ingredients_grams_check'
  ) THEN
    ALTER TABLE recipe_ingredients
      ADD CONSTRAINT recipe_ingredients_grams_check
      CHECK (grams_equivalent > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'recipe_ingredients'::regclass
      AND conname = 'recipe_ingredients_quantity_check'
  ) THEN
    ALTER TABLE recipe_ingredients
      ADD CONSTRAINT recipe_ingredients_quantity_check
      CHECK (quantity > 0);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_recipe_ingredients_recipe_id
  ON recipe_ingredients (recipe_id);
CREATE INDEX IF NOT EXISTS idx_recipe_ingredients_food_id
  ON recipe_ingredients (food_id);

-- ---------------------------------------------------------------------------
-- per-serving summary: core values required; optional values stay NULL
-- ---------------------------------------------------------------------------
ALTER TABLE recipe_nutrition_summary
  ALTER COLUMN calories_kcal DROP DEFAULT,
  ALTER COLUMN protein_g DROP DEFAULT,
  ALTER COLUMN carbs_g DROP DEFAULT,
  ALTER COLUMN fat_g DROP DEFAULT,
  ALTER COLUMN fiber_g DROP DEFAULT,
  ALTER COLUMN sugar_g DROP DEFAULT,
  ALTER COLUMN sodium_mg DROP DEFAULT,
  ALTER COLUMN calories_kcal SET NOT NULL,
  ALTER COLUMN protein_g SET NOT NULL,
  ALTER COLUMN carbs_g SET NOT NULL,
  ALTER COLUMN fat_g SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'recipe_nutrition_summary'::regclass
      AND conname = 'recipe_nutrition_summary_nonnegative_check'
  ) THEN
    ALTER TABLE recipe_nutrition_summary
      ADD CONSTRAINT recipe_nutrition_summary_nonnegative_check
      CHECK (
        calories_kcal >= 0 AND protein_g >= 0 AND carbs_g >= 0 AND fat_g >= 0
        AND (fiber_g IS NULL OR fiber_g >= 0)
        AND (sugar_g IS NULL OR sugar_g >= 0)
        AND (sodium_mg IS NULL OR sodium_mg >= 0)
      );
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- steps: optional Amharic instruction; times only when known
-- ---------------------------------------------------------------------------
ALTER TABLE recipe_steps
  ADD COLUMN IF NOT EXISTS instruction_am TEXT;

ALTER TABLE recipe_steps
  ALTER COLUMN recipe_id SET NOT NULL,
  ALTER COLUMN duration_minutes DROP DEFAULT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'recipe_steps'::regclass AND conname = 'recipe_steps_step_number_check'
  ) THEN
    ALTER TABLE recipe_steps
      ADD CONSTRAINT recipe_steps_step_number_check
      CHECK (step_number > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'recipe_steps'::regclass AND conname = 'recipe_steps_duration_check'
  ) THEN
    ALTER TABLE recipe_steps
      ADD CONSTRAINT recipe_steps_duration_check
      CHECK (duration_minutes IS NULL OR duration_minutes >= 0);
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- tag verification (vegan / fasting_friendly / gluten_free etc.)
-- ---------------------------------------------------------------------------
ALTER TABLE food_tag_map
  ADD COLUMN IF NOT EXISTS is_verified BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS verified_source TEXT,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMP;

COMMIT;
