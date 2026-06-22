/**
 * Seed script: Insert Bread (White) and Milk (Whole) with accurate USDA data (per 100g).
 * 
 * Sources:
 *   Bread: USDA FoodData Central — Bread, white, commercially prepared (NDB #18069)
 *   Milk:  USDA FoodData Central — Milk, whole, 3.25% milkfat (NDB #01077)
 */
const pool = require('./server/db');

async function getOrCreateCategory(client, name) {
  const existing = await client.query(`SELECT category_id FROM food_categories WHERE name = $1`, [name]);
  if (existing.rows.length > 0) return existing.rows[0].category_id;
  const res = await client.query(`INSERT INTO food_categories (name, level) VALUES ($1, 0) RETURNING category_id`, [name]);
  return res.rows[0].category_id;
}

async function linkAllergens(client, foodId, names) {
  for (const name of names) {
    const res = await client.query(`SELECT allergen_id FROM allergens WHERE name = $1`, [name]);
    if (res.rows.length > 0) {
      await client.query(`INSERT INTO food_allergens (food_id, allergen_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [foodId, res.rows[0].allergen_id]);
    }
  }
}

async function linkTags(client, foodId, names) {
  for (const name of names) {
    const res = await client.query(`SELECT tag_id FROM food_tags WHERE name = $1`, [name]);
    if (res.rows.length > 0) {
      await client.query(`INSERT INTO food_tag_map (food_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [foodId, res.rows[0].tag_id]);
    }
  }
}

async function linkMeals(client, foodId, meals) {
  for (const { name, score } of meals) {
    const res = await client.query(`SELECT meal_type_id FROM meal_types WHERE name = $1`, [name]);
    if (res.rows.length > 0) {
      await client.query(`INSERT INTO food_meal_suitability (food_id, meal_type_id, suitability_score) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`, [foodId, res.rows[0].meal_type_id, score]);
    }
  }
}

async function seedBreadAndMilk() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // ═══════════════════════════════════════════════════
    // BREAD (White, commercially prepared) — per 100g
    // USDA NDB #18069
    // ═══════════════════════════════════════════════════
    const breadCatId = await getOrCreateCategory(client, 'Grains & Cereals');

    const breadRes = await client.query(`
      INSERT INTO foods (name, scientific_name, description, food_culture, food_type, category_id, is_recipe, is_active, image_url)
      VALUES (
        'Bread (White)',
        'Triticum aestivum',
        'Standard white bread made from refined wheat flour. A staple carbohydrate source worldwide, providing quick energy. One regular slice (25g) contains about 67 kcal and 2g of protein. Best paired with protein sources for balanced nutrition.',
        'global',
        'cooked',
        $1, false, true,
        'https://images.unsplash.com/photo-1549931319-a545753467c8?w=600&q=80'
      ) RETURNING food_id
    `, [breadCatId]);
    const breadId = breadRes.rows[0].food_id;
    console.log('✅ Bread inserted — food_id:', breadId);

    // Macronutrients per 100g
    await client.query(`
      INSERT INTO food_macronutrients (food_id, calories_kcal, protein_g, carbs_g, fat_g, fiber_g, sugar_g, saturated_fat_g, trans_fat_g, cholesterol_mg)
      VALUES ($1, 265, 9.43, 49.2, 3.29, 2.7, 5.34, 0.681, 0, 0)
    `, [breadId]);

    // Micronutrients per 100g
    await client.query(`
      INSERT INTO food_micronutrients (food_id, sodium_mg, potassium_mg, calcium_mg, iron_mg, magnesium_mg, zinc_mg, phosphorus_mg, vitamin_a_mcg, vitamin_c_mg, vitamin_d_iu, vitamin_b12_mcg, folate_mcg)
      VALUES ($1, 491, 115, 151, 3.6, 25, 0.74, 97, 0, 0, 0, 0, 111)
    `, [breadId]);

    // Portions
    await client.query(`
      INSERT INTO food_portions (food_id, portion_name, grams_equivalent, is_default) VALUES
      ($1, '1 slice', 25, true),
      ($1, '2 slices', 50, false),
      ($1, '100g', 100, false),
      ($1, '1 loaf (small)', 400, false)
    `, [breadId]);

    // Goal scores
    await client.query(`
      INSERT INTO food_goal_scores (food_id, fat_loss_score, muscle_gain_score, endurance_score, heart_health_score, diabetes_score)
      VALUES ($1, 4.0, 5.5, 8.0, 5.0, 3.5)
    `, [breadId]);

    // Quality metrics
    await client.query(`
      INSERT INTO food_quality_metrics (food_id, glycemic_index, glycemic_load, satiety_score, inflammation_score, nutrient_density_score, protein_quality_score)
      VALUES ($1, 75, 37, 4.5, 5.0, 4.2, 4.8)
    `, [breadId]);

    // Macro index
    await client.query(`
      INSERT INTO food_macro_index (food_id, protein_density, carb_density, fat_density, calorie_density, fiber_density)
      VALUES ($1, 0.36, 1.86, 0.12, 2.65, 0.10)
    `, [breadId]);

    // Allergens
    await linkAllergens(client, breadId, ['wheat', 'gluten']);

    // Tags
    await linkTags(client, breadId, ['vegetarian', 'halal']);

    // Meal suitability
    await linkMeals(client, breadId, [
      { name: 'breakfast', score: 9.0 },
      { name: 'lunch', score: 7.5 },
      { name: 'snack', score: 6.0 },
      { name: 'pre_workout', score: 7.0 }
    ]);

    // Price & Availability
    await client.query(`INSERT INTO food_prices (food_id, region, avg_price_per_kg, last_updated) VALUES ($1, 'Addis Ababa, Ethiopia', 80, CURRENT_DATE)`, [breadId]);
    await client.query(`INSERT INTO food_availability (food_id, region, availability_score, market_type) VALUES ($1, 'Addis Ababa, Ethiopia', 9.5, 'local_market')`, [breadId]);
    await client.query(`INSERT INTO food_usage_stats (food_id, times_recommended, times_selected, times_skipped) VALUES ($1, 0, 0, 0)`, [breadId]);

    console.log('🍞 Bread fully seeded!\n');

    // ═══════════════════════════════════════════════════
    // MILK (Whole, 3.25% milkfat) — per 100g
    // USDA NDB #01077
    // ═══════════════════════════════════════════════════
    const milkCatId = await getOrCreateCategory(client, 'Eggs & Dairy');

    const milkRes = await client.query(`
      INSERT INTO foods (name, scientific_name, description, food_culture, food_type, category_id, is_recipe, is_active, image_url)
      VALUES (
        'Milk (Whole)',
        'Bos taurus',
        'Whole cow''s milk with 3.25% milkfat. An excellent source of calcium, vitamin D, and high-quality protein. One cup (244g) provides about 149 kcal, 8g protein, and 276mg calcium. Essential for bone health and muscle recovery.',
        'global',
        'beverage',
        $1, false, true,
        'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=600&q=80'
      ) RETURNING food_id
    `, [milkCatId]);
    const milkId = milkRes.rows[0].food_id;
    console.log('✅ Milk inserted — food_id:', milkId);

    // Macronutrients per 100g
    await client.query(`
      INSERT INTO food_macronutrients (food_id, calories_kcal, protein_g, carbs_g, fat_g, fiber_g, sugar_g, saturated_fat_g, trans_fat_g, cholesterol_mg)
      VALUES ($1, 61, 3.15, 4.78, 3.27, 0, 5.05, 1.865, 0.108, 10)
    `, [milkId]);

    // Micronutrients per 100g
    await client.query(`
      INSERT INTO food_micronutrients (food_id, sodium_mg, potassium_mg, calcium_mg, iron_mg, magnesium_mg, zinc_mg, phosphorus_mg, vitamin_a_mcg, vitamin_c_mg, vitamin_d_iu, vitamin_b12_mcg, folate_mcg)
      VALUES ($1, 43, 132, 113, 0.03, 10, 0.37, 84, 46, 0, 40, 0.45, 5)
    `, [milkId]);

    // Portions
    await client.query(`
      INSERT INTO food_portions (food_id, portion_name, grams_equivalent, is_default) VALUES
      ($1, '1 cup (244ml)', 244, true),
      ($1, '1 glass (200ml)', 206, false),
      ($1, '100ml', 103, false),
      ($1, '1 tablespoon', 15, false),
      ($1, '100g', 100, false)
    `, [milkId]);

    // Goal scores
    await client.query(`
      INSERT INTO food_goal_scores (food_id, fat_loss_score, muscle_gain_score, endurance_score, heart_health_score, diabetes_score)
      VALUES ($1, 5.5, 7.5, 6.0, 6.5, 5.0)
    `, [milkId]);

    // Quality metrics
    await client.query(`
      INSERT INTO food_quality_metrics (food_id, glycemic_index, glycemic_load, satiety_score, inflammation_score, nutrient_density_score, protein_quality_score)
      VALUES ($1, 27, 1.3, 6.0, 3.0, 7.8, 8.5)
    `, [milkId]);

    // Macro index
    await client.query(`
      INSERT INTO food_macro_index (food_id, protein_density, carb_density, fat_density, calorie_density, fiber_density)
      VALUES ($1, 0.52, 0.78, 0.54, 0.61, 0)
    `, [milkId]);

    // Allergens
    await linkAllergens(client, milkId, ['milk']);

    // Tags
    await linkTags(client, milkId, ['vegetarian', 'halal', 'high_protein']);

    // Meal suitability
    await linkMeals(client, milkId, [
      { name: 'breakfast', score: 9.5 },
      { name: 'snack', score: 7.5 },
      { name: 'post_workout', score: 8.0 },
      { name: 'dinner', score: 5.0 }
    ]);

    // Price & Availability
    await client.query(`INSERT INTO food_prices (food_id, region, avg_price_per_kg, last_updated) VALUES ($1, 'Addis Ababa, Ethiopia', 120, CURRENT_DATE)`, [milkId]);
    await client.query(`INSERT INTO food_availability (food_id, region, availability_score, market_type) VALUES ($1, 'Addis Ababa, Ethiopia', 8.5, 'local_market')`, [milkId]);
    await client.query(`INSERT INTO food_usage_stats (food_id, times_recommended, times_selected, times_skipped) VALUES ($1, 0, 0, 0)`, [milkId]);

    console.log('🥛 Milk fully seeded!\n');

    await client.query('COMMIT');
    console.log('✅ Both Bread and Milk seeded with complete USDA-accurate nutrition data!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Seed failed:', err.message);
  } finally {
    client.release();
    process.exit(0);
  }
}

seedBreadAndMilk();
