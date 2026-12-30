-- HAIIL nutrition metadata alignment (legacy V2, superseded by
-- sql/nutrition-v3-three-level.sql). Unknown nutrition metadata stays NULL;
-- this file must never inject default prices or budget tiers.

ALTER TABLE foods
  ADD COLUMN IF NOT EXISTS name_am VARCHAR(120),
  ADD COLUMN IF NOT EXISTS description_am TEXT,
  ADD COLUMN IF NOT EXISTS price_per_portion_etb FLOAT,
  ADD COLUMN IF NOT EXISTS budget_tier VARCHAR(20),
  ADD COLUMN IF NOT EXISTS spice_level VARCHAR(20),
  ADD COLUMN IF NOT EXISTS vehicle_type VARCHAR(20);

ALTER TABLE food_portions
  ADD COLUMN IF NOT EXISTS portion_name_am VARCHAR(80);

ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS food_preferences JSONB DEFAULT '{}'::jsonb;

UPDATE user_profiles
   SET food_preferences = COALESCE(food_preferences, '{}'::jsonb);
