const pool = require('./db');

async function migrate() {
  console.log('🔄 Running database migrations...\n');

  const queries = [
    // 1. Food Categories (hierarchical)
    `CREATE TABLE IF NOT EXISTS food_categories (
      category_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      parent_id UUID REFERENCES food_categories(category_id) ON DELETE SET NULL,
      name VARCHAR(100) NOT NULL,
      level INT DEFAULT 0,
      created_at TIMESTAMP DEFAULT NOW()
    )`,

    // 2. Foods (core entity)
    `CREATE TABLE IF NOT EXISTS foods (
      food_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(120) NOT NULL,
      scientific_name VARCHAR(120),
      description TEXT,
      food_culture VARCHAR(20) DEFAULT 'global' CHECK (food_culture IN ('ethiopian','global','mixed')),
      food_type VARCHAR(20) DEFAULT 'raw' CHECK (food_type IN ('raw','cooked','snack','beverage','supplement')),
      category_id UUID REFERENCES food_categories(category_id) ON DELETE SET NULL,
      is_recipe BOOLEAN DEFAULT FALSE,
      is_active BOOLEAN DEFAULT TRUE,
      image_url TEXT,
      video_url TEXT,
      price_per_kg_etb FLOAT DEFAULT 0,
      price_per_portion_etb FLOAT DEFAULT 0,
      budget_tier VARCHAR(20) DEFAULT 'budget_friendly',
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )`,

    `CREATE INDEX IF NOT EXISTS idx_food_name ON foods(name)`,
    `CREATE INDEX IF NOT EXISTS idx_food_category ON foods(category_id)`,

    // 3. Food Macronutrients (per 100g)
    `CREATE TABLE IF NOT EXISTS food_macronutrients (
      food_id UUID PRIMARY KEY REFERENCES foods(food_id) ON DELETE CASCADE,
      calories_kcal FLOAT DEFAULT 0,
      protein_g FLOAT DEFAULT 0,
      carbs_g FLOAT DEFAULT 0,
      fat_g FLOAT DEFAULT 0,
      fiber_g FLOAT DEFAULT 0,
      sugar_g FLOAT DEFAULT 0,
      saturated_fat_g FLOAT DEFAULT 0,
      trans_fat_g FLOAT DEFAULT 0,
      cholesterol_mg FLOAT DEFAULT 0
    )`,

    // 4. Food Micronutrients (per 100g)
    `CREATE TABLE IF NOT EXISTS food_micronutrients (
      food_id UUID PRIMARY KEY REFERENCES foods(food_id) ON DELETE CASCADE,
      sodium_mg FLOAT DEFAULT 0,
      potassium_mg FLOAT DEFAULT 0,
      calcium_mg FLOAT DEFAULT 0,
      iron_mg FLOAT DEFAULT 0,
      magnesium_mg FLOAT DEFAULT 0,
      zinc_mg FLOAT DEFAULT 0,
      phosphorus_mg FLOAT DEFAULT 0,
      vitamin_a_mcg FLOAT DEFAULT 0,
      vitamin_c_mg FLOAT DEFAULT 0,
      vitamin_d_iu FLOAT DEFAULT 0,
      vitamin_b12_mcg FLOAT DEFAULT 0,
      folate_mcg FLOAT DEFAULT 0
    )`,

    // 5. Food Portions
    `CREATE TABLE IF NOT EXISTS food_portions (
      portion_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      food_id UUID REFERENCES foods(food_id) ON DELETE CASCADE,
      portion_name VARCHAR(80) NOT NULL,
      grams_equivalent FLOAT NOT NULL,
      is_default BOOLEAN DEFAULT FALSE
    )`,

    // 6. Recipes
    `CREATE TABLE IF NOT EXISTS recipes (
      recipe_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      food_id UUID UNIQUE REFERENCES foods(food_id) ON DELETE CASCADE,
      servings INT DEFAULT 1,
      prep_time_min INT DEFAULT 0,
      cook_time_min INT DEFAULT 0,
      difficulty VARCHAR(10) DEFAULT 'easy' CHECK (difficulty IN ('easy','medium','hard'))
    )`,

    // 7. Recipe Ingredients
    `CREATE TABLE IF NOT EXISTS recipe_ingredients (
      ingredient_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      recipe_id UUID REFERENCES recipes(recipe_id) ON DELETE CASCADE,
      food_id UUID REFERENCES foods(food_id) ON DELETE CASCADE,
      quantity FLOAT NOT NULL,
      unit VARCHAR(20),
      grams_equivalent FLOAT DEFAULT 0,
      role VARCHAR(20) DEFAULT 'base' CHECK (role IN ('base','protein','vegetable','sauce','topping','drink','side'))
    )`,

    // 7b. Recipe Steps
    `CREATE TABLE IF NOT EXISTS recipe_steps (
      step_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      recipe_id UUID REFERENCES recipes(recipe_id) ON DELETE CASCADE,
      step_number INT NOT NULL,
      instruction TEXT NOT NULL,
      duration_minutes INT DEFAULT 0
    )`,

    // 8. Recipe Nutrition Summary (precomputed)
    `CREATE TABLE IF NOT EXISTS recipe_nutrition_summary (
      recipe_id UUID PRIMARY KEY REFERENCES recipes(recipe_id) ON DELETE CASCADE,
      calories_kcal FLOAT DEFAULT 0,
      protein_g FLOAT DEFAULT 0,
      carbs_g FLOAT DEFAULT 0,
      fat_g FLOAT DEFAULT 0,
      fiber_g FLOAT DEFAULT 0,
      sugar_g FLOAT DEFAULT 0,
      sodium_mg FLOAT DEFAULT 0
    )`,

    // 9. Food Goal Scores (AI intelligence)
    `CREATE TABLE IF NOT EXISTS food_goal_scores (
      food_id UUID PRIMARY KEY REFERENCES foods(food_id) ON DELETE CASCADE,
      fat_loss_score FLOAT DEFAULT 0,
      muscle_gain_score FLOAT DEFAULT 0,
      endurance_score FLOAT DEFAULT 0,
      heart_health_score FLOAT DEFAULT 0,
      diabetes_score FLOAT DEFAULT 0
    )`,

    // 10. Food Quality Metrics
    `CREATE TABLE IF NOT EXISTS food_quality_metrics (
      food_id UUID PRIMARY KEY REFERENCES foods(food_id) ON DELETE CASCADE,
      glycemic_index FLOAT DEFAULT 0,
      glycemic_load FLOAT DEFAULT 0,
      satiety_score FLOAT DEFAULT 0,
      inflammation_score FLOAT DEFAULT 0,
      nutrient_density_score FLOAT DEFAULT 0,
      protein_quality_score FLOAT DEFAULT 0
    )`,

    // 11. Food Macro Index (precomputed densities)
    `CREATE TABLE IF NOT EXISTS food_macro_index (
      food_id UUID PRIMARY KEY REFERENCES foods(food_id) ON DELETE CASCADE,
      protein_density FLOAT DEFAULT 0,
      carb_density FLOAT DEFAULT 0,
      fat_density FLOAT DEFAULT 0,
      calorie_density FLOAT DEFAULT 0,
      fiber_density FLOAT DEFAULT 0
    )`,

    // 12. Food Usage Stats
    `CREATE TABLE IF NOT EXISTS food_usage_stats (
      food_id UUID PRIMARY KEY REFERENCES foods(food_id) ON DELETE CASCADE,
      times_recommended INT DEFAULT 0,
      times_selected INT DEFAULT 0,
      times_skipped INT DEFAULT 0,
      last_used DATE
    )`,

    // 13. Allergens
    `CREATE TABLE IF NOT EXISTS allergens (
      allergen_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(80) NOT NULL UNIQUE
    )`,

    // 14. Food Allergens (M2M)
    `CREATE TABLE IF NOT EXISTS food_allergens (
      food_id UUID REFERENCES foods(food_id) ON DELETE CASCADE,
      allergen_id UUID REFERENCES allergens(allergen_id) ON DELETE CASCADE,
      PRIMARY KEY(food_id, allergen_id)
    )`,

    // 15. Food Tags
    `CREATE TABLE IF NOT EXISTS food_tags (
      tag_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(80) NOT NULL UNIQUE
    )`,

    // 16. Food Tag Map (M2M)
    `CREATE TABLE IF NOT EXISTS food_tag_map (
      food_id UUID REFERENCES foods(food_id) ON DELETE CASCADE,
      tag_id UUID REFERENCES food_tags(tag_id) ON DELETE CASCADE,
      PRIMARY KEY(food_id, tag_id)
    )`,

    // 17. Food Interactions
    `CREATE TABLE IF NOT EXISTS food_interactions (
      interaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      food_id UUID REFERENCES foods(food_id) ON DELETE CASCADE,
      related_food_id UUID REFERENCES foods(food_id) ON DELETE CASCADE,
      rule_type VARCHAR(20) CHECK (rule_type IN ('avoid_with','avoid_after','avoid_before')),
      reason TEXT,
      severity_score FLOAT DEFAULT 0,
      time_gap_minutes INT DEFAULT 0
    )`,

    // 18. Food Substitutions
    `CREATE TABLE IF NOT EXISTS food_substitutions (
      food_id UUID REFERENCES foods(food_id) ON DELETE CASCADE,
      substitute_food_id UUID REFERENCES foods(food_id) ON DELETE CASCADE,
      substitution_type VARCHAR(20) CHECK (substitution_type IN ('cheaper','higher_protein','lower_calorie','vegetarian','lower_sodium')),
      priority_score FLOAT DEFAULT 0,
      PRIMARY KEY(food_id, substitute_food_id)
    )`,

    // 19. Food Prices
    `CREATE TABLE IF NOT EXISTS food_prices (
      price_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      food_id UUID REFERENCES foods(food_id) ON DELETE CASCADE,
      region VARCHAR(100),
      avg_price_per_kg FLOAT DEFAULT 0,
      last_updated DATE DEFAULT CURRENT_DATE
    )`,

    // 20. Food Availability
    `CREATE TABLE IF NOT EXISTS food_availability (
      food_id UUID REFERENCES foods(food_id) ON DELETE CASCADE,
      region VARCHAR(100),
      availability_score FLOAT DEFAULT 0,
      market_type VARCHAR(20) CHECK (market_type IN ('local_market','supermarket','imported')),
      PRIMARY KEY(food_id, region)
    )`,

    // 21. Meal Types
    `CREATE TABLE IF NOT EXISTS meal_types (
      meal_type_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(50) NOT NULL UNIQUE
    )`,

    // 22. Food Meal Suitability
    `CREATE TABLE IF NOT EXISTS food_meal_suitability (
      food_id UUID REFERENCES foods(food_id) ON DELETE CASCADE,
      meal_type_id UUID REFERENCES meal_types(meal_type_id) ON DELETE CASCADE,
      suitability_score FLOAT DEFAULT 0,
      PRIMARY KEY(food_id, meal_type_id)
    )`,

    // 23. Meal Templates
    `CREATE TABLE IF NOT EXISTS meal_templates (
      template_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      meal_type VARCHAR(20) CHECK (meal_type IN ('breakfast','lunch','dinner','snack','pre_workout','post_workout')),
      protein_category VARCHAR(100),
      carb_category VARCHAR(100),
      fat_category VARCHAR(100),
      vegetable_category VARCHAR(100),
      created_at TIMESTAMP DEFAULT NOW()
    )`,

    // 24. Meal Combos
    `CREATE TABLE IF NOT EXISTS meal_combos (
      combo_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(150) NOT NULL UNIQUE,
      description TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    )`,

    // 25. Meal Combo Items (M2M)
    `CREATE TABLE IF NOT EXISTS meal_combo_items (
      combo_id UUID REFERENCES meal_combos(combo_id) ON DELETE CASCADE,
      food_id UUID REFERENCES foods(food_id) ON DELETE CASCADE,
      PRIMARY KEY(combo_id, food_id)
    )`,

    // Seed default meal types
    `INSERT INTO meal_types (name) VALUES 
      ('breakfast'),('lunch'),('dinner'),('snack'),('pre_workout'),('post_workout')
    ON CONFLICT (name) DO NOTHING`,

    // Seed some common allergens
    `INSERT INTO allergens (name) VALUES 
      ('milk'),('eggs'),('peanuts'),('tree_nuts'),('soy'),('wheat'),('fish'),('shellfish'),('sesame'),('gluten')
    ON CONFLICT (name) DO NOTHING`,

    // Seed some common tags
    `INSERT INTO food_tags (name) VALUES 
      ('vegan'),('vegetarian'),('halal'),('kosher'),('keto'),('paleo'),('gluten_free'),('dairy_free'),('high_protein'),('low_carb'),('low_fat'),('organic'),('whole_grain'),('sugar_free')
    ON CONFLICT (name) DO NOTHING`,

    // Upgrade schema with pricing if updating existing DB
    `ALTER TABLE foods ADD COLUMN IF NOT EXISTS price_per_kg_etb FLOAT DEFAULT 0`,
    `ALTER TABLE foods ADD COLUMN IF NOT EXISTS price_per_portion_etb FLOAT DEFAULT 0`,
    `ALTER TABLE foods ADD COLUMN IF NOT EXISTS budget_tier VARCHAR(20) DEFAULT 'budget_friendly'`,
    `ALTER TABLE recipes ADD COLUMN IF NOT EXISTS cost_per_serving_etb FLOAT DEFAULT 0`,
    `ALTER TABLE recipe_nutrition_summary ADD COLUMN IF NOT EXISTS cost_per_serving_etb FLOAT DEFAULT 0`
  ];

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const q of queries) {
      await client.query(q);
    }
    await client.query('COMMIT');
    console.log('✅ All tables created successfully!');
    console.log('✅ Default meal types, allergens, and tags seeded.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Migration failed:', err.message);
    throw err;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  migrate().then(() => process.exit(0)).catch(() => process.exit(1));
}

module.exports = migrate;
