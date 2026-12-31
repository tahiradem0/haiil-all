-- HAIIL nutrition v4: database-backed, budget-aware meal composer.
--
-- Additive and idempotent. Existing rows, nutrition values, relationships and
-- legacy plan columns are preserved. Unknown values stay NULL.
--
-- Apply with:
--   node scripts/migrate-nutrition-v4.mjs
--
-- Data classification backfill is deliberately narrow:
--   * active recipe-based prepared_food/dish -> menu_role = 'main_prepared'
--   * active ingredient already tagged suggestion_addon -> menu_role = 'simple_addon'
-- Nothing is inferred for draft/unverified rows.

BEGIN;

ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS daily_budget_etb double precision,
  ADD COLUMN IF NOT EXISTS meal_budget_etb double precision,
  ADD COLUMN IF NOT EXISTS prep_limitations text[] NOT NULL DEFAULT ARRAY[]::text[];

ALTER TABLE foods
  ADD COLUMN IF NOT EXISTS menu_role varchar(30),
  ADD COLUMN IF NOT EXISTS preparation_type varchar(30),
  ADD COLUMN IF NOT EXISTS requires_cooking boolean,
  ADD COLUMN IF NOT EXISTS serving_unit varchar(10),
  ADD COLUMN IF NOT EXISTS serving_volume_ml double precision,
  ADD COLUMN IF NOT EXISTS meal_replacement_allowed boolean,
  ADD COLUMN IF NOT EXISTS max_per_week integer;

ALTER TABLE food_prices
  ADD COLUMN IF NOT EXISTS min_price_per_kg double precision,
  ADD COLUMN IF NOT EXISTS max_price_per_kg double precision;

CREATE TABLE IF NOT EXISTS food_pairing_rules (
  rule_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  food_id uuid NOT NULL REFERENCES foods(food_id) ON DELETE CASCADE,
  related_food_id uuid REFERENCES foods(food_id) ON DELETE CASCADE,
  related_category_id uuid REFERENCES food_categories(category_id) ON DELETE CASCADE,
  rule_type varchar(10) NOT NULL,
  meal_period varchar(20),
  source text,
  created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_food_pairing_rules_food
  ON food_pairing_rules(food_id);
CREATE INDEX IF NOT EXISTS idx_food_pairing_rules_related
  ON food_pairing_rules(related_food_id);

ALTER TABLE "MealPlan"
  ADD COLUMN IF NOT EXISTS "estimatedCostMinEtb" double precision,
  ADD COLUMN IF NOT EXISTS "estimatedCostMaxEtb" double precision,
  ADD COLUMN IF NOT EXISTS "budgetEtb" double precision,
  ADD COLUMN IF NOT EXISTS "budgetStatus" varchar(30),
  ADD COLUMN IF NOT EXISTS "nutritionCompleteness" varchar(30);

ALTER TABLE "MealPlanItem"
  ADD COLUMN IF NOT EXISTS "itemRole" varchar(20),
  ADD COLUMN IF NOT EXISTS "fiber" double precision,
  ADD COLUMN IF NOT EXISTS "priceMinEtb" double precision,
  ADD COLUMN IF NOT EXISTS "priceMaxEtb" double precision,
  ADD COLUMN IF NOT EXISTS "nutritionComplete" boolean;

-- Unknown nutrients must remain NULL rather than being flattened to 0.
ALTER TABLE "MealPlan"
  ALTER COLUMN "totalCalories" DROP NOT NULL,
  ALTER COLUMN "totalProtein" DROP NOT NULL,
  ALTER COLUMN "totalCarbs" DROP NOT NULL,
  ALTER COLUMN "totalFat" DROP NOT NULL;

ALTER TABLE "MealPlanItem"
  ALTER COLUMN "calories" DROP NOT NULL,
  ALTER COLUMN "protein" DROP NOT NULL,
  ALTER COLUMN "carbs" DROP NOT NULL,
  ALTER COLUMN "fat" DROP NOT NULL;

CREATE TABLE IF NOT EXISTS "MealPlanSuggestion" (
  "id" text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "mealPlanId" text NOT NULL REFERENCES "MealPlan"(id) ON DELETE CASCADE,
  "mealType" varchar(50) NOT NULL,
  "rank" integer NOT NULL,
  "selected" boolean NOT NULL DEFAULT false,
  "suggestionKey" varchar(120) NOT NULL,
  "payload" jsonb NOT NULL,
  "estimatedCostMinEtb" double precision,
  "estimatedCostMaxEtb" double precision,
  "budgetStatus" varchar(30),
  "nutritionStatus" varchar(30),
  "createdAt" timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "MealPlanSuggestion_mealPlanId_mealType_rank_key"
  ON "MealPlanSuggestion"("mealPlanId", "mealType", "rank");
CREATE INDEX IF NOT EXISTS "MealPlanSuggestion_mealPlanId_idx"
  ON "MealPlanSuggestion"("mealPlanId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_profiles_budget_positive'
  ) THEN
    ALTER TABLE user_profiles
      ADD CONSTRAINT user_profiles_budget_positive
      CHECK (
        (daily_budget_etb IS NULL OR daily_budget_etb > 0)
        AND (meal_budget_etb IS NULL OR meal_budget_etb > 0)
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'food_prices_range_positive'
  ) THEN
    ALTER TABLE food_prices
      ADD CONSTRAINT food_prices_range_positive
      CHECK (
        (min_price_per_kg IS NULL OR min_price_per_kg > 0)
        AND (max_price_per_kg IS NULL OR max_price_per_kg > 0)
        AND (
          min_price_per_kg IS NULL
          OR max_price_per_kg IS NULL
          OR min_price_per_kg <= max_price_per_kg
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'foods_serving_volume_positive'
  ) THEN
    ALTER TABLE foods
      ADD CONSTRAINT foods_serving_volume_positive
      CHECK (serving_volume_ml IS NULL OR serving_volume_ml > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'foods_max_per_week_positive'
  ) THEN
    ALTER TABLE foods
      ADD CONSTRAINT foods_max_per_week_positive
      CHECK (max_per_week IS NULL OR max_per_week > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'food_pairing_rules_type_check'
  ) THEN
    ALTER TABLE food_pairing_rules
      ADD CONSTRAINT food_pairing_rules_type_check
      CHECK (rule_type IN ('pair', 'avoid'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'MealPlan_cost_range_check'
  ) THEN
    ALTER TABLE "MealPlan"
      ADD CONSTRAINT "MealPlan_cost_range_check"
      CHECK (
        ("estimatedCostMinEtb" IS NULL OR "estimatedCostMinEtb" >= 0)
        AND ("estimatedCostMaxEtb" IS NULL OR "estimatedCostMaxEtb" >= 0)
        AND ("budgetEtb" IS NULL OR "budgetEtb" > 0)
        AND (
          "estimatedCostMinEtb" IS NULL
          OR "estimatedCostMaxEtb" IS NULL
          OR "estimatedCostMinEtb" <= "estimatedCostMaxEtb"
        )
      );
  END IF;
END $$;

-- Approved records already present in the active catalogue.
UPDATE foods f
SET menu_role = 'main_prepared'
WHERE f.menu_role IS NULL
  AND f.is_active = true
  AND f.food_type IN ('prepared_food', 'dish')
  AND EXISTS (SELECT 1 FROM recipes r WHERE r.food_id = f.food_id);

UPDATE foods f
SET menu_role = 'simple_addon'
WHERE f.menu_role IS NULL
  AND f.is_active = true
  AND f.food_type = 'ingredient'
  AND EXISTS (
    SELECT 1
    FROM food_tag_map ftm
    JOIN food_tags ft ON ft.tag_id = ftm.tag_id
    WHERE ftm.food_id = f.food_id
      AND lower(ft.name) = 'suggestion_addon'
  );

-- Draft-only drinkable menu records. These stay inactive and carry no
-- nutrient, portion or price values until a recipe and market price are
-- verified. Existing names are never overwritten.
INSERT INTO foods (name, name_am, description, food_type, is_active, menu_role, meal_type)
SELECT v.name, v.name_am, v.description, 'prepared_food', false, 'drinkable', NULL
FROM (VALUES
  ('Buna (Ethiopian Coffee)', 'ቡና', 'Draft drinkable menu item: recipe, serving volume, nutrients and price pending verification.'),
  ('Shai (Ethiopian Spiced Tea)', 'ሻይ', 'Draft drinkable menu item: recipe, serving volume, nutrients and price pending verification.'),
  ('Telba (Flaxseed Drink)', 'ጤልባ', 'Draft drinkable menu item: recipe, serving volume, nutrients and price pending verification.'),
  ('Keneto (Barley Drink)', 'ቀንቶ', 'Draft drinkable menu item: recipe, serving volume, nutrients and price pending verification.'),
  ('Avocado Juice (Spris)', 'አቮካዶ ጁስ', 'Draft drinkable menu item: recipe, serving volume, nutrients and price pending verification.'),
  ('Mango Juice', 'የማንጎ ጁስ', 'Draft drinkable menu item: recipe, serving volume, nutrients and price pending verification.')
) AS v(name, name_am, description)
WHERE NOT EXISTS (
  SELECT 1 FROM foods f WHERE lower(f.name) = lower(v.name)
);

COMMIT;
