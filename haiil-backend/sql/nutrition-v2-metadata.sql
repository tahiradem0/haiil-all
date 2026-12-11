-- HAIIL V2 nutrition metadata alignment.
-- Idempotent: safe to run repeatedly against Neon or any PostgreSQL database.
-- The queries in src/modules/nutrition-ai/ also tolerate these columns being
-- absent (see nutrition-catalog.service.ts), so a deploy never hard-depends on
-- this file having run first.

ALTER TABLE foods
  ADD COLUMN IF NOT EXISTS name_am VARCHAR(120),
  ADD COLUMN IF NOT EXISTS description_am TEXT,
  ADD COLUMN IF NOT EXISTS price_per_portion_etb FLOAT DEFAULT 65,
  ADD COLUMN IF NOT EXISTS budget_tier VARCHAR(20) DEFAULT 'medium',
  ADD COLUMN IF NOT EXISTS spice_level VARCHAR(20) DEFAULT 'mild',
  ADD COLUMN IF NOT EXISTS vehicle_type VARCHAR(20) DEFAULT 'none';

ALTER TABLE food_portions
  ADD COLUMN IF NOT EXISTS portion_name_am VARCHAR(80);

ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS food_preferences JSONB DEFAULT '{}'::jsonb;

-- Existing rows must never fail filtering/scoring because a new column is NULL.
UPDATE foods
   SET name_am               = COALESCE(name_am, ''),
       price_per_portion_etb = COALESCE(NULLIF(price_per_portion_etb, 0), 65),
       budget_tier           = COALESCE(NULLIF(budget_tier, ''), 'medium'),
       spice_level           = COALESCE(NULLIF(spice_level, ''), 'mild'),
       vehicle_type          = COALESCE(NULLIF(vehicle_type, ''), 'none')
 WHERE is_active = true;

UPDATE food_portions
   SET portion_name_am = CASE
     WHEN lower(portion_name) LIKE '%plate%' THEN '1 ሳህን'
     WHEN lower(portion_name) LIKE '%bowl%' THEN '1 ጎድጓዳ ሳህን'
     WHEN lower(portion_name) LIKE '%cup%' THEN '1 ኩባያ'
     WHEN lower(portion_name) LIKE '%g%' OR lower(portion_name) LIKE '%gram%' THEN '100 ግ'
     ELSE portion_name
   END
 WHERE COALESCE(portion_name_am, '') = '';

UPDATE user_profiles
   SET food_preferences = COALESCE(food_preferences, '{}'::jsonb);
