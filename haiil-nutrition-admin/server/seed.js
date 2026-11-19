const pool = require('./db');
require('dotenv').config();

// Load generated food data from JSON
const seedDataObj = require('./seed-data.json');
const sampleFoods = seedDataObj.foods;

async function seed() {
    console.log(`🌱 Seeding ${sampleFoods.length} foods from seed-data.json...`);
    const client = await pool.connect();

    try {
        let categoriesResult = await client.query('SELECT category_id, name FROM food_categories');
        if (categoriesResult.rows.length === 0) {
            await client.query("INSERT INTO food_categories (name) VALUES ('Proteins'), ('Vegetables'), ('Carbohydrates'), ('Fats'), ('Fruits')");
            categoriesResult = await client.query('SELECT category_id, name FROM food_categories');
        }

        const categoriesMap = {};
        for (let c of categoriesResult.rows) {
            categoriesMap[c.name.toLowerCase()] = c.category_id;
        }

        const assignCategory = (foodName) => {
            const n = foodName.toLowerCase();
            if (n.includes('chicken') || n.includes('egg') || n.includes('shiro')) return categoriesMap['proteins'] || categoriesResult.rows[0].category_id;
            if (n.includes('broccoli') || n.includes('potato')) return categoriesMap['vegetables'] || categoriesResult.rows[0].category_id;
            if (n.includes('rice') || n.includes('injera')) return categoriesMap['carbohydrates'] || categoriesResult.rows[0].category_id;
            if (n.includes('avocado') || n.includes('almond')) return categoriesMap['fats'] || categoriesResult.rows[0].category_id;
            return categoriesResult.rows[0].category_id;
        };

        for (const data of sampleFoods) {
            const categoryId = assignCategory(data.name);
            const existing = await client.query('SELECT food_id FROM foods WHERE name = $1', [data.name]);

            let foodId;
            const pricePerKg = data.price_per_kg_etb || 0;
            const pricePerPortion = data.price_per_portion_etb || 0;
            const budgetTier = data.budget_tier || 'budget_friendly';

            if (existing.rows.length > 0) {
                // UPDATE existing food
                foodId = existing.rows[0].food_id;
                await client.query(`
                    UPDATE foods SET description=$1, food_culture=$2, food_type=$3, category_id=$4, is_recipe=$5,
                                     price_per_kg_etb=$6, price_per_portion_etb=$7, budget_tier=$8
                    WHERE food_id=$9
                `, [data.description, data.food_culture, data.food_type, categoryId, data.is_recipe, pricePerKg, pricePerPortion, budgetTier, foodId]);

                // Delete old related data to re-insert
                await client.query('DELETE FROM food_macronutrients WHERE food_id=$1', [foodId]);
                await client.query('DELETE FROM food_micronutrients WHERE food_id=$1', [foodId]);
                await client.query('DELETE FROM food_portions WHERE food_id=$1', [foodId]);
                await client.query('DELETE FROM food_goal_scores WHERE food_id=$1', [foodId]);
                await client.query('DELETE FROM food_quality_metrics WHERE food_id=$1', [foodId]);
            } else {
                // INSERT new food
                const foodResult = await client.query(`
                    INSERT INTO foods (name, scientific_name, description, food_culture, food_type, category_id, is_recipe, is_active,
                                       price_per_kg_etb, price_per_portion_etb, budget_tier)
                    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING food_id
                `, [data.name, data.scientific_name, data.description, data.food_culture, data.food_type, categoryId, data.is_recipe, true,
                    pricePerKg, pricePerPortion, budgetTier]);
                foodId = foodResult.rows[0].food_id;
            }

            // Macronutrients
            const m = data.macronutrients;
            await client.query(`
                INSERT INTO food_macronutrients (food_id, calories_kcal, protein_g, carbs_g, fat_g, fiber_g, sugar_g, saturated_fat_g, trans_fat_g, cholesterol_mg)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
            `, [foodId, m.calories_kcal, m.protein_g, m.carbs_g, m.fat_g, m.fiber_g, m.sugar_g, m.saturated_fat_g, m.trans_fat_g, m.cholesterol_mg]);

            // Micronutrients
            const mi = data.micronutrients;
            await client.query(`
                INSERT INTO food_micronutrients (food_id, sodium_mg, potassium_mg, calcium_mg, iron_mg, magnesium_mg, zinc_mg, phosphorus_mg, vitamin_a_mcg, vitamin_c_mg, vitamin_d_iu, vitamin_b12_mcg, folate_mcg)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
            `, [foodId, mi.sodium_mg, mi.potassium_mg, mi.calcium_mg, mi.iron_mg, mi.magnesium_mg, mi.zinc_mg, mi.phosphorus_mg, mi.vitamin_a_mcg, mi.vitamin_c_mg, mi.vitamin_d_iu, mi.vitamin_b12_mcg, mi.folate_mcg]);

            // Portions
            for (const p of data.portions) {
                await client.query(`
                    INSERT INTO food_portions (food_id, portion_name, grams_equivalent, is_default)
                    VALUES ($1,$2,$3,$4)
                `, [foodId, p.portion_name, p.grams_equivalent, p.is_default || false]);
            }

            // Goal scores
            const g = data.goal_scores;
            await client.query(`
                INSERT INTO food_goal_scores (food_id, fat_loss_score, muscle_gain_score, endurance_score, heart_health_score, diabetes_score)
                VALUES ($1,$2,$3,$4,$5,$6)
            `, [foodId, g.fat_loss_score, g.muscle_gain_score, g.endurance_score, g.heart_health_score, g.diabetes_score]);

            // Quality metrics
            const q = data.quality_metrics;
            await client.query(`
                INSERT INTO food_quality_metrics (food_id, glycemic_index, glycemic_load, satiety_score, inflammation_score, nutrient_density_score, protein_quality_score)
                VALUES ($1,$2,$3,$4,$5,$6,$7)
            `, [foodId, q.glycemic_index, q.glycemic_load, q.satiety_score, q.inflammation_score, q.nutrient_density_score, q.protein_quality_score]);

            console.log(`✅ ${existing.rows.length > 0 ? 'Updated' : 'Loaded'}: ${data.name}`);
        }

        console.log('🎉 Seeding successfully completed!');
    } catch (err) {
        console.error('❌ Seeding failed:', err.message);
    } finally {
        client.release();
        pool.end();
    }
}

seed();
