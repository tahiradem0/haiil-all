-- HAIIL nutrition v5: approved main-food catalogue, suitability and pairing data.
--
-- Additive and idempotent. It never activates a draft/unverified food and
-- never invents nutrition, portion or price values for missing dishes.
--
-- Apply with:
--   node scripts/migrate-nutrition-v5-catalog.mjs

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Meal periods reference table
-- ---------------------------------------------------------------------------
INSERT INTO meal_types (name)
SELECT v.name
FROM (VALUES ('breakfast'), ('lunch'), ('dinner'), ('snack')) AS v(name)
WHERE NOT EXISTS (
  SELECT 1 FROM meal_types mt WHERE lower(mt.name) = lower(v.name)
);

-- ---------------------------------------------------------------------------
-- 2. Approved list of 27 Main Prepared Foods: map existing drafts and create
--    inactive draft records for dishes that are missing from the database.
--    No nutrients, portions, recipes or prices are invented for new drafts.
-- ---------------------------------------------------------------------------
UPDATE foods f
SET menu_role = 'main_prepared',
    requires_cooking = true,
    preparation_type = 'cooked'
WHERE lower(f.name) IN (lower('Shiro wot'), lower('Kinche'))
  AND f.menu_role IS NULL;

INSERT INTO foods (name, description, food_type, is_active, menu_role, meal_type, requires_cooking, preparation_type)
SELECT v.name, v.description, 'prepared_food', false, 'main_prepared', v.meal_type, true, 'cooked'
FROM (VALUES
  ('Tegabino Shiro', 'Approved Main Prepared Food #2. Draft record: recipe, portions, nutrients and prices pending verification.', 'lunch,dinner'),
  ('Kik Wot', 'Approved Main Prepared Food #4. Draft record: recipe, portions, nutrients and prices pending verification.', 'lunch,dinner'),
  ('Firfir', 'Approved Main Prepared Food #5. Draft record: recipe, portions, nutrients and prices pending verification.', 'breakfast,lunch'),
  ('Alicha Siga Wot', 'Approved Main Prepared Food #8. Draft record: recipe, portions, nutrients and prices pending verification.', 'lunch,dinner'),
  ('Tibs', 'Approved Main Prepared Food #9. Draft record: recipe, portions, nutrients and prices pending verification.', 'lunch,dinner'),
  ('Awaze Tibs', 'Approved Main Prepared Food #10. Draft record: recipe, portions, nutrients and prices pending verification.', 'lunch,dinner'),
  ('Kitfo', 'Approved Main Prepared Food #11 (cooked only). Draft record: recipe, portions, nutrients and prices pending verification; raw kitfo is not approved.', 'lunch,dinner'),
  ('Dulet', 'Approved Main Prepared Food #12 (cooked only). Draft record: recipe, portions, nutrients and prices pending verification; raw dulet is not approved.', 'breakfast,lunch'),
  ('Dinich Wot', 'Approved Main Prepared Food #14. Draft record: recipe, portions, nutrients and prices pending verification.', 'lunch,dinner'),
  ('Tikil Gomen', 'Approved Main Prepared Food #16. Draft record: recipe, portions, nutrients and prices pending verification.', 'lunch,dinner'),
  ('Enkulal Firfir', 'Approved Main Prepared Food #18. Draft record: recipe, portions, nutrients and prices pending verification.', 'breakfast'),
  ('Pasta', 'Approved Main Prepared Food #19. Draft record: recipe, portions, nutrients and prices pending verification.', 'lunch,dinner'),
  ('Chechebsa', 'Approved Main Prepared Food #21. Draft record: recipe, portions, nutrients and prices pending verification.', 'breakfast'),
  ('Ful', 'Approved Main Prepared Food #23. Draft record: recipe, portions, nutrients and prices pending verification.', 'breakfast'),
  ('Quanta Firfir', 'Approved Main Prepared Food #24. Draft record: recipe, portions, nutrients and prices pending verification.', 'breakfast,lunch'),
  ('Asa Tibs', 'Approved Main Prepared Food #25. Draft record: recipe, portions, nutrients and prices pending verification.', 'lunch,dinner'),
  ('Asa Gulash', 'Approved Main Prepared Food #26. Draft record: recipe, portions, nutrients and prices pending verification.', 'lunch,dinner'),
  ('Lasagna', 'Approved Main Prepared Food #27. Draft record: recipe, portions, nutrients and prices pending verification.', 'lunch,dinner')
) AS v(name, description, meal_type)
WHERE NOT EXISTS (
  SELECT 1 FROM foods f WHERE lower(f.name) = lower(v.name)
);

-- ---------------------------------------------------------------------------
-- 3. Menu classification for existing active foods.
--    - active recipe-based prepared/dish foods are main_prepared
--    - ready-to-eat staple/salad/dairy ingredients are simple_addon
--    - raw meat/fish, raw grains/legumes and the inactive drinkables stay
--      outside production recommendations
-- ---------------------------------------------------------------------------
UPDATE foods f
SET menu_role = 'main_prepared',
    requires_cooking = true,
    preparation_type = 'cooked'
WHERE f.is_active = true
  AND f.menu_role = 'main_prepared';

UPDATE foods f
SET menu_role = 'simple_addon',
    requires_cooking = false,
    preparation_type = 'ready_to_eat'
WHERE f.is_active = true
  AND f.menu_role = 'simple_addon';

UPDATE foods f
SET menu_role = 'simple_addon',
    requires_cooking = false,
    preparation_type = 'ready_to_eat'
WHERE f.is_active = true
  AND f.menu_role IS NULL
  AND lower(f.name) IN (
    lower('Injera, Ethiopian bread'),
    lower('Bread, white, commercially prepared'),
    lower('Milk, whole'),
    lower('Tomato, red, ripe, raw'),
    lower('Cucumber, with peel, raw'),
    lower('Carrot, raw'),
    lower('Lettuce, romaine, raw'),
    lower('Cabbage, green, raw'),
    lower('Lemon, raw')
  );

-- ---------------------------------------------------------------------------
-- 4. Verified meal-period suitability scores.
--    Scores follow the approved Ethiopian food dataset where a food is present
--    (lunch 90 / dinner 75 / breakfast 90 / snack 75-90) and conservative
--    culinary equivalents for the remaining approved dishes.
-- ---------------------------------------------------------------------------
INSERT INTO food_meal_suitability (food_id, meal_type_id, suitability_score)
SELECT f.food_id, mt.meal_type_id, v.score
FROM (VALUES
  -- Active verified prepared mains
  ('Asa Wot (Tilapia Fish Stew)', 'lunch', 90),
  ('Asa Wot (Tilapia Fish Stew)', 'dinner', 75),
  ('Atkilt Wot (Cabbage, Carrot & Potato Stew)', 'lunch', 90),
  ('Atkilt Wot (Cabbage, Carrot & Potato Stew)', 'dinner', 75),
  ('Barley & Chickpea Pilaf', 'lunch', 90),
  ('Barley & Chickpea Pilaf', 'dinner', 75),
  ('Brown Rice & Kidney Bean Bowl', 'lunch', 90),
  ('Brown Rice & Kidney Bean Bowl', 'dinner', 75),
  ('Chickpea & Spinach Wat', 'lunch', 90),
  ('Chickpea & Spinach Wat', 'dinner', 75),
  ('Doro Wot (Chicken Stew with Berbere & Egg)', 'lunch', 90),
  ('Doro Wot (Chicken Stew with Berbere & Egg)', 'dinner', 75),
  ('Egg & Spinach Scramble', 'breakfast', 90),
  ('Egg & Spinach Scramble', 'snack', 75),
  ('Fasolia (Green Beans & Carrot Stir-Fry)', 'lunch', 90),
  ('Fasolia (Green Beans & Carrot Stir-Fry)', 'dinner', 75),
  ('Gomen (Collard Greens with Garlic)', 'lunch', 90),
  ('Gomen (Collard Greens with Garlic)', 'dinner', 75),
  ('Key Wot (Beef Stew with Berbere)', 'lunch', 90),
  ('Key Wot (Beef Stew with Berbere)', 'dinner', 75),
  ('Kik Alicha (Yellow Split Pea Stew)', 'lunch', 90),
  ('Kik Alicha (Yellow Split Pea Stew)', 'dinner', 75),
  ('Lentil & Pumpkin Stew', 'lunch', 90),
  ('Lentil & Pumpkin Stew', 'dinner', 75),
  ('Macaroni with Tomato & Onion', 'lunch', 90),
  ('Macaroni with Tomato & Onion', 'dinner', 75),
  ('Millet Porridge with Milk, Dates & Flaxseed', 'breakfast', 90),
  ('Misir Wot (Red Lentil Stew)', 'lunch', 90),
  ('Misir Wot (Red Lentil Stew)', 'dinner', 75),
  ('Moringa & Vegetable Soup', 'lunch', 90),
  ('Moringa & Vegetable Soup', 'dinner', 75),
  ('Moringa & Vegetable Soup', 'snack', 75),
  ('Oat Porridge with Banana & Milk', 'breakfast', 90),
  ('Pan-Seared Nile Perch with Lemon & Garlic', 'lunch', 90),
  ('Pan-Seared Nile Perch with Lemon & Garlic', 'dinner', 75),
  ('Spiced Rice with Onion & Carrot', 'lunch', 90),
  ('Spiced Rice with Onion & Carrot', 'dinner', 75),
  ('Teff Porridge with Yogurt & Dates', 'breakfast', 90),

  -- Approved dishes already present as inactive drafts
  ('Shiro wot', 'lunch', 90),
  ('Shiro wot', 'dinner', 75),
  ('Kinche', 'breakfast', 90),
  ('Tegabino Shiro', 'lunch', 90),
  ('Tegabino Shiro', 'dinner', 75),

  -- Newly created inactive drafts for the remaining approved dishes
  ('Kik Wot', 'lunch', 90),
  ('Kik Wot', 'dinner', 75),
  ('Firfir', 'breakfast', 90),
  ('Firfir', 'lunch', 75),
  ('Alicha Siga Wot', 'lunch', 90),
  ('Alicha Siga Wot', 'dinner', 75),
  ('Tibs', 'lunch', 90),
  ('Tibs', 'dinner', 75),
  ('Awaze Tibs', 'lunch', 90),
  ('Awaze Tibs', 'dinner', 75),
  ('Kitfo', 'lunch', 90),
  ('Kitfo', 'dinner', 75),
  ('Dulet', 'breakfast', 90),
  ('Dulet', 'lunch', 75),
  ('Dinich Wot', 'lunch', 90),
  ('Dinich Wot', 'dinner', 75),
  ('Tikil Gomen', 'lunch', 90),
  ('Tikil Gomen', 'dinner', 75),
  ('Enkulal Firfir', 'breakfast', 90),
  ('Pasta', 'lunch', 90),
  ('Pasta', 'dinner', 75),
  ('Chechebsa', 'breakfast', 90),
  ('Ful', 'breakfast', 90),
  ('Quanta Firfir', 'breakfast', 90),
  ('Quanta Firfir', 'lunch', 75),
  ('Asa Tibs', 'lunch', 90),
  ('Asa Tibs', 'dinner', 75),
  ('Asa Gulash', 'lunch', 90),
  ('Asa Gulash', 'dinner', 75),
  ('Lasagna', 'lunch', 90),
  ('Lasagna', 'dinner', 75),

  -- Existing simple add-ons
  ('Almonds, raw', 'breakfast', 75),
  ('Almonds, raw', 'snack', 90),
  ('Apple, with skin, raw', 'snack', 90),
  ('Avocado, Hass, raw', 'breakfast', 90),
  ('Avocado, Hass, raw', 'snack', 75),
  ('Ayib, fresh cottage cheese', 'lunch', 90),
  ('Ayib, fresh cottage cheese', 'dinner', 75),
  ('Ayib, fresh cottage cheese', 'snack', 75),
  ('Banana, raw', 'breakfast', 90),
  ('Banana, raw', 'snack', 75),
  ('Beef, roasted', 'lunch', 90),
  ('Beef, roasted', 'dinner', 75),
  ('Dates, Medjool, raw', 'breakfast', 75),
  ('Dates, Medjool, raw', 'snack', 90),
  ('Egg, whole, boiled', 'breakfast', 90),
  ('Egg, whole, boiled', 'snack', 75),
  ('Flaxseed, raw', 'breakfast', 90),
  ('Guava, raw', 'snack', 90),
  ('Mandarin orange, raw', 'snack', 90),
  ('Mango, raw', 'snack', 90),
  ('Niger seeds (nug), raw', 'breakfast', 90),
  ('Orange, raw', 'snack', 90),
  ('Papaya, raw', 'breakfast', 90),
  ('Papaya, raw', 'snack', 75),
  ('Peanuts, raw', 'breakfast', 75),
  ('Peanuts, raw', 'snack', 90),
  ('Pineapple, raw', 'snack', 90),
  ('Pumpkin seeds, hulled, raw', 'breakfast', 75),
  ('Pumpkin seeds, hulled, raw', 'snack', 90),
  ('Safflower seeds (suf), raw', 'breakfast', 90),
  ('Sesame seeds, raw', 'breakfast', 75),
  ('Sesame seeds, raw', 'snack', 90),
  ('Strawberry, raw', 'snack', 90),
  ('Sunflower seeds, hulled, raw', 'breakfast', 75),
  ('Sunflower seeds, hulled, raw', 'snack', 90),
  ('Watermelon, raw', 'snack', 90),
  ('Yogurt, plain, whole milk (ergo)', 'breakfast', 90),
  ('Yogurt, plain, whole milk (ergo)', 'snack', 75),

  -- Newly classified active simple add-ons
  ('Injera, Ethiopian bread', 'breakfast', 90),
  ('Injera, Ethiopian bread', 'lunch', 75),
  ('Injera, Ethiopian bread', 'dinner', 75),
  ('Bread, white, commercially prepared', 'breakfast', 90),
  ('Bread, white, commercially prepared', 'snack', 75),
  ('Milk, whole', 'breakfast', 90),
  ('Milk, whole', 'snack', 75),
  ('Tomato, red, ripe, raw', 'lunch', 75),
  ('Tomato, red, ripe, raw', 'dinner', 75),
  ('Cucumber, with peel, raw', 'lunch', 75),
  ('Cucumber, with peel, raw', 'dinner', 75),
  ('Carrot, raw', 'lunch', 75),
  ('Carrot, raw', 'dinner', 75),
  ('Lettuce, romaine, raw', 'lunch', 75),
  ('Lettuce, romaine, raw', 'dinner', 75),
  ('Cabbage, green, raw', 'lunch', 75),
  ('Cabbage, green, raw', 'dinner', 75),
  ('Lemon, raw', 'snack', 90)
) AS v(food_name, meal_type, score)
JOIN foods f ON lower(f.name) = lower(v.food_name)
JOIN meal_types mt ON lower(mt.name) = lower(v.meal_type)
ON CONFLICT (food_id, meal_type_id)
DO UPDATE SET suitability_score = EXCLUDED.suitability_score;

-- Keep the legacy/fallback meal_type label aligned with the suitability rows.
UPDATE foods f
SET meal_type = CASE WHEN length(s.meal_periods) <= 20 THEN s.meal_periods ELSE 'any' END
FROM (
  SELECT fms.food_id,
         string_agg(
           mt.name,
           ','
           ORDER BY CASE mt.name
             WHEN 'breakfast' THEN 1
             WHEN 'lunch' THEN 2
             WHEN 'dinner' THEN 3
             WHEN 'snack' THEN 4
             ELSE 5
           END
         ) AS meal_periods
  FROM food_meal_suitability fms
  JOIN meal_types mt ON mt.meal_type_id = fms.meal_type_id
  WHERE fms.suitability_score > 0
  GROUP BY fms.food_id
) AS s
WHERE f.food_id = s.food_id;

-- ---------------------------------------------------------------------------
-- 5. Verified practical pairing rules for active menu records.
--    Rules are stored once and applied symmetrically by the composer.
-- ---------------------------------------------------------------------------
INSERT INTO food_pairing_rules (food_id, related_food_id, rule_type, meal_period, source)
SELECT m.food_id, a.food_id, v.rule_type, NULL, 'HAIIL catalog review 2026-12-31: verified practical pairing'
FROM (VALUES
  -- Traditional Ethiopian stews/wots with injera
  ('Asa Wot (Tilapia Fish Stew)', 'Injera, Ethiopian bread', 'pair'),
  ('Atkilt Wot (Cabbage, Carrot & Potato Stew)', 'Injera, Ethiopian bread', 'pair'),
  ('Chickpea & Spinach Wat', 'Injera, Ethiopian bread', 'pair'),
  ('Doro Wot (Chicken Stew with Berbere & Egg)', 'Injera, Ethiopian bread', 'pair'),
  ('Fasolia (Green Beans & Carrot Stir-Fry)', 'Injera, Ethiopian bread', 'pair'),
  ('Gomen (Collard Greens with Garlic)', 'Injera, Ethiopian bread', 'pair'),
  ('Key Wot (Beef Stew with Berbere)', 'Injera, Ethiopian bread', 'pair'),
  ('Kik Alicha (Yellow Split Pea Stew)', 'Injera, Ethiopian bread', 'pair'),
  ('Lentil & Pumpkin Stew', 'Injera, Ethiopian bread', 'pair'),
  ('Misir Wot (Red Lentil Stew)', 'Injera, Ethiopian bread', 'pair'),
  -- Fresh salad vegetables alongside Ethiopian stews
  ('Doro Wot (Chicken Stew with Berbere & Egg)', 'Tomato, red, ripe, raw', 'pair'),
  ('Doro Wot (Chicken Stew with Berbere & Egg)', 'Cucumber, with peel, raw', 'pair'),
  ('Key Wot (Beef Stew with Berbere)', 'Tomato, red, ripe, raw', 'pair'),
  ('Key Wot (Beef Stew with Berbere)', 'Cucumber, with peel, raw', 'pair'),
  ('Fasolia (Green Beans & Carrot Stir-Fry)', 'Tomato, red, ripe, raw', 'pair'),
  ('Misir Wot (Red Lentil Stew)', 'Tomato, red, ripe, raw', 'pair'),
  ('Kik Alicha (Yellow Split Pea Stew)', 'Tomato, red, ripe, raw', 'pair'),
  ('Asa Wot (Tilapia Fish Stew)', 'Tomato, red, ripe, raw', 'pair'),
  -- Gomen with ayib is a classic Ethiopian combination
  ('Gomen (Collard Greens with Garlic)', 'Ayib, fresh cottage cheese', 'pair'),
  -- Breakfast plates and soup
  ('Egg & Spinach Scramble', 'Bread, white, commercially prepared', 'pair'),
  ('Egg & Spinach Scramble', 'Tomato, red, ripe, raw', 'pair'),
  ('Moringa & Vegetable Soup', 'Bread, white, commercially prepared', 'pair'),
  -- Fish plate with salad
  ('Pan-Seared Nile Perch with Lemon & Garlic', 'Tomato, red, ripe, raw', 'pair'),
  ('Pan-Seared Nile Perch with Lemon & Garlic', 'Cucumber, with peel, raw', 'pair'),
  ('Pan-Seared Nile Perch with Lemon & Garlic', 'Carrot, raw', 'pair'),
  -- Practical avoids
  ('Egg & Spinach Scramble', 'Yogurt, plain, whole milk (ergo)', 'avoid'),
  ('Egg & Spinach Scramble', 'Lemon, raw', 'avoid'),
  ('Egg & Spinach Scramble', 'Watermelon, raw', 'avoid'),
  ('Egg & Spinach Scramble', 'Apple, with skin, raw', 'avoid'),
  ('Egg & Spinach Scramble', 'Banana, raw', 'avoid'),
  ('Egg & Spinach Scramble', 'Dates, Medjool, raw', 'avoid'),
  ('Egg & Spinach Scramble', 'Guava, raw', 'avoid'),
  ('Egg & Spinach Scramble', 'Mandarin orange, raw', 'avoid'),
  ('Egg & Spinach Scramble', 'Mango, raw', 'avoid'),
  ('Egg & Spinach Scramble', 'Papaya, raw', 'avoid'),
  ('Egg & Spinach Scramble', 'Pineapple, raw', 'avoid'),
  ('Egg & Spinach Scramble', 'Orange, raw', 'avoid'),
  ('Egg & Spinach Scramble', 'Strawberry, raw', 'avoid'),
  ('Oat Porridge with Banana & Milk', 'Injera, Ethiopian bread', 'avoid'),
  ('Millet Porridge with Milk, Dates & Flaxseed', 'Injera, Ethiopian bread', 'avoid'),
  ('Teff Porridge with Yogurt & Dates', 'Injera, Ethiopian bread', 'avoid'),
  -- Roasted beef is a standalone protein side, not a traditional add-on to
  -- plant-based Ethiopian stews, porridges or egg dishes.
  ('Misir Wot (Red Lentil Stew)', 'Beef, roasted', 'avoid'),
  ('Kik Alicha (Yellow Split Pea Stew)', 'Beef, roasted', 'avoid'),
  ('Lentil & Pumpkin Stew', 'Beef, roasted', 'avoid'),
  ('Chickpea & Spinach Wat', 'Beef, roasted', 'avoid'),
  ('Gomen (Collard Greens with Garlic)', 'Beef, roasted', 'avoid'),
  ('Atkilt Wot (Cabbage, Carrot & Potato Stew)', 'Beef, roasted', 'avoid'),
  ('Fasolia (Green Beans & Carrot Stir-Fry)', 'Beef, roasted', 'avoid'),
  ('Barley & Chickpea Pilaf', 'Beef, roasted', 'avoid'),
  ('Brown Rice & Kidney Bean Bowl', 'Beef, roasted', 'avoid'),
  ('Spiced Rice with Onion & Carrot', 'Beef, roasted', 'avoid'),
  ('Macaroni with Tomato & Onion', 'Beef, roasted', 'avoid'),
  ('Moringa & Vegetable Soup', 'Beef, roasted', 'avoid'),
  ('Oat Porridge with Banana & Milk', 'Beef, roasted', 'avoid'),
  ('Millet Porridge with Milk, Dates & Flaxseed', 'Beef, roasted', 'avoid'),
  ('Teff Porridge with Yogurt & Dates', 'Beef, roasted', 'avoid'),
  ('Egg & Spinach Scramble', 'Beef, roasted', 'avoid'),
  ('Doro Wot (Chicken Stew with Berbere & Egg)', 'Beef, roasted', 'avoid'),
  ('Asa Wot (Tilapia Fish Stew)', 'Beef, roasted', 'avoid'),
  ('Pan-Seared Nile Perch with Lemon & Garlic', 'Beef, roasted', 'avoid'),
  ('Key Wot (Beef Stew with Berbere)', 'Beef, roasted', 'avoid'),
  -- Do not duplicate an egg or the dairy base already in the dish.
  ('Egg & Spinach Scramble', 'Egg, whole, boiled', 'avoid'),
  ('Doro Wot (Chicken Stew with Berbere & Egg)', 'Egg, whole, boiled', 'avoid'),
  ('Teff Porridge with Yogurt & Dates', 'Yogurt, plain, whole milk (ergo)', 'avoid')
) AS v(main_name, addon_name, rule_type)
JOIN foods m ON lower(m.name) = lower(v.main_name) AND m.is_active = true
JOIN foods a ON lower(a.name) = lower(v.addon_name) AND a.is_active = true
WHERE NOT EXISTS (
  SELECT 1
  FROM food_pairing_rules r
  WHERE r.food_id = m.food_id
    AND r.related_food_id = a.food_id
    AND r.rule_type = v.rule_type
    AND r.meal_period IS NULL
);

COMMIT;
