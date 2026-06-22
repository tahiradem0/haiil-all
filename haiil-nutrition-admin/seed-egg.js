/**
 * Seed script: Insert one complete "Egg (Whole, Raw)" food entry
 * with accurate USDA nutritional data (per 100g).
 * 
 * Source: USDA FoodData Central — Egg, whole, raw, fresh (NDB #01123)
 */
const pool = require('./server/db');

async function seedEgg() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Create a category for Eggs
    const catRes = await client.query(`
      INSERT INTO food_categories (name, level)
      VALUES ('Eggs & Dairy', 0)
      ON CONFLICT DO NOTHING
      RETURNING category_id
    `);
    let categoryId;
    if (catRes.rows.length > 0) {
      categoryId = catRes.rows[0].category_id;
    } else {
      const existing = await client.query(`SELECT category_id FROM food_categories WHERE name = 'Eggs & Dairy'`);
      categoryId = existing.rows[0].category_id;
    }

    // 2. Insert the food item
    const foodRes = await client.query(`
      INSERT INTO foods (name, scientific_name, description, food_culture, food_type, category_id, is_recipe, is_active, image_url)
      VALUES (
        'Egg (Whole, Raw)',
        'Gallus gallus domesticus',
        'A whole raw chicken egg. One of the most nutrient-dense foods available, eggs are an excellent source of complete protein, B vitamins, choline, selenium, and healthy fats. A single large egg (50g) contains about 72 kcal, 6.3g protein, and 4.8g fat.',
        'global',
        'raw',
        $1,
        false,
        true,
        'https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?w=600&q=80'
      )
      RETURNING food_id
    `, [categoryId]);
    const foodId = foodRes.rows[0].food_id;
    console.log('✅ Food inserted — food_id:', foodId);

    // 3. Macronutrients (per 100g — USDA values)
    await client.query(`
      INSERT INTO food_macronutrients (food_id, calories_kcal, protein_g, carbs_g, fat_g, fiber_g, sugar_g, saturated_fat_g, trans_fat_g, cholesterol_mg)
      VALUES ($1, 143, 12.56, 0.72, 9.51, 0, 0.37, 3.126, 0.038, 372)
    `, [foodId]);
    console.log('✅ Macronutrients inserted');

    // 4. Micronutrients (per 100g — USDA values)
    await client.query(`
      INSERT INTO food_micronutrients (food_id, sodium_mg, potassium_mg, calcium_mg, iron_mg, magnesium_mg, zinc_mg, phosphorus_mg, vitamin_a_mcg, vitamin_c_mg, vitamin_d_iu, vitamin_b12_mcg, folate_mcg)
      VALUES ($1, 142, 138, 56, 1.75, 12, 1.29, 198, 160, 0, 82, 0.89, 47)
    `, [foodId]);
    console.log('✅ Micronutrients inserted');

    // 5. Portions
    await client.query(`
      INSERT INTO food_portions (food_id, portion_name, grams_equivalent, is_default) VALUES
      ($1, '1 large egg', 50, true),
      ($1, '1 medium egg', 44, false),
      ($1, '1 small egg', 38, false),
      ($1, '100g', 100, false),
      ($1, '1 cup (chopped)', 136, false)
    `, [foodId]);
    console.log('✅ Portions inserted');

    // 6. Goal Scores (eggs are excellent for muscle gain, good for fat loss)
    await client.query(`
      INSERT INTO food_goal_scores (food_id, fat_loss_score, muscle_gain_score, endurance_score, heart_health_score, diabetes_score)
      VALUES ($1, 7.5, 9.0, 6.5, 6.0, 7.0)
    `, [foodId]);
    console.log('✅ Goal scores inserted');

    // 7. Quality Metrics
    await client.query(`
      INSERT INTO food_quality_metrics (food_id, glycemic_index, glycemic_load, satiety_score, inflammation_score, nutrient_density_score, protein_quality_score)
      VALUES ($1, 0, 0, 8.5, 2.0, 9.2, 9.7)
    `, [foodId]);
    console.log('✅ Quality metrics inserted');

    // 8. Macro Index (density scores)
    await client.query(`
      INSERT INTO food_macro_index (food_id, protein_density, carb_density, fat_density, calorie_density, fiber_density)
      VALUES ($1, 0.88, 0.05, 0.66, 1.43, 0)
    `, [foodId]);
    console.log('✅ Macro index inserted');

    // 9. Link allergen: "eggs"
    const allergenRes = await client.query(`SELECT allergen_id FROM allergens WHERE name = 'eggs'`);
    if (allergenRes.rows.length > 0) {
      await client.query(`
        INSERT INTO food_allergens (food_id, allergen_id) VALUES ($1, $2)
        ON CONFLICT DO NOTHING
      `, [foodId, allergenRes.rows[0].allergen_id]);
      console.log('✅ Allergen "eggs" linked');
    }

    // 10. Link tags: high_protein, keto, halal
    const tagNames = ['high_protein', 'keto', 'halal'];
    for (const tagName of tagNames) {
      const tagRes = await client.query(`SELECT tag_id FROM food_tags WHERE name = $1`, [tagName]);
      if (tagRes.rows.length > 0) {
        await client.query(`
          INSERT INTO food_tag_map (food_id, tag_id) VALUES ($1, $2)
          ON CONFLICT DO NOTHING
        `, [foodId, tagRes.rows[0].tag_id]);
      }
    }
    console.log('✅ Tags linked (high_protein, keto, halal)');

    // 11. Meal suitability (eggs are great for breakfast, snack, post_workout)
    const mealNames = ['breakfast', 'snack', 'post_workout'];
    const mealScores = [9.5, 7.0, 8.5];
    for (let i = 0; i < mealNames.length; i++) {
      const mealRes = await client.query(`SELECT meal_type_id FROM meal_types WHERE name = $1`, [mealNames[i]]);
      if (mealRes.rows.length > 0) {
        await client.query(`
          INSERT INTO food_meal_suitability (food_id, meal_type_id, suitability_score) VALUES ($1, $2, $3)
          ON CONFLICT DO NOTHING
        `, [foodId, mealRes.rows[0].meal_type_id, mealScores[i]]);
      }
    }
    console.log('✅ Meal suitability scores inserted');

    // 12. Price (Ethiopia region)
    await client.query(`
      INSERT INTO food_prices (food_id, region, avg_price_per_kg, last_updated)
      VALUES ($1, 'Addis Ababa, Ethiopia', 250, CURRENT_DATE)
    `, [foodId]);
    console.log('✅ Regional price inserted');

    // 13. Availability
    await client.query(`
      INSERT INTO food_availability (food_id, region, availability_score, market_type)
      VALUES ($1, 'Addis Ababa, Ethiopia', 9.0, 'local_market')
    `, [foodId]);
    console.log('✅ Availability inserted');

    // 14. Usage stats (initialized at 0)
    await client.query(`
      INSERT INTO food_usage_stats (food_id, times_recommended, times_selected, times_skipped)
      VALUES ($1, 0, 0, 0)
    `, [foodId]);
    console.log('✅ Usage stats initialized');

    await client.query('COMMIT');
    console.log('\n🥚 Egg successfully seeded with complete USDA-accurate nutrition data!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Seed failed:', err.message);
  } finally {
    client.release();
    process.exit(0);
  }
}

seedEgg();
