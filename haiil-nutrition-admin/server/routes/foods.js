const router = require('express').Router();
const pool = require('../db');
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');

// Configure Cloudinary
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

// Multer config for food images/videos
const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
        folder: 'haiil',
        resource_type: 'auto'
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 100 * 1024 * 1024 }, // 100MB for videos
    fileFilter: (req, file, cb) => {
        const allowed = /jpeg|jpg|png|gif|webp|mp4|mov|avi|webm/;
        const ext = allowed.test(path.extname(file.originalname).toLowerCase());
        const mime = allowed.test(file.mimetype);
        cb(null, ext || mime);
    }
});

// GET /api/foods — List all foods with search, pagination, filters
router.get('/', async (req, res) => {
    try {
        const { search, category_id, food_type, food_culture, is_recipe, page = 1, limit = 50 } = req.query;
        const offset = (page - 1) * limit;
        let where = ['1=1'];
        let params = [];
        let idx = 1;

        if (search) {
            where.push(`(f.name ILIKE $${idx} OR f.description ILIKE $${idx})`);
            params.push(`%${search}%`);
            idx++;
        }
        if (category_id) {
            where.push(`f.category_id = $${idx}`);
            params.push(category_id);
            idx++;
        }
        if (food_type) {
            where.push(`f.food_type = $${idx}`);
            params.push(food_type);
            idx++;
        }
        if (food_culture) {
            where.push(`f.food_culture = $${idx}`);
            params.push(food_culture);
            idx++;
        }
        if (is_recipe !== undefined) {
            where.push(`f.is_recipe = $${idx}`);
            params.push(is_recipe === 'true');
            idx++;
        }

        const countQuery = `SELECT COUNT(*) FROM foods f WHERE ${where.join(' AND ')}`;
        const countResult = await pool.query(countQuery, params);
        const total = parseInt(countResult.rows[0].count);

        const dataQuery = `
      SELECT f.*, c.name as category_name
      FROM foods f
      LEFT JOIN food_categories c ON f.category_id = c.category_id
      WHERE ${where.join(' AND ')}
      ORDER BY f.name ASC
      LIMIT $${idx} OFFSET $${idx + 1}
    `;
        params.push(parseInt(limit), parseInt(offset));

        const result = await pool.query(dataQuery, params);
        res.json({
            foods: result.rows,
            total,
            page: parseInt(page),
            pages: Math.ceil(total / limit)
        });
    } catch (err) {
        console.error('Error fetching foods:', err);
        res.status(500).json({ error: err.message });
    }
});

// GET /api/foods/:id — Get single food with all related data
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const food = await pool.query(`
      SELECT f.*, c.name as category_name
      FROM foods f
      LEFT JOIN food_categories c ON f.category_id = c.category_id
      WHERE f.food_id = $1
    `, [id]);

        if (food.rows.length === 0) return res.status(404).json({ error: 'Food not found' });

        const macros = await pool.query('SELECT * FROM food_macronutrients WHERE food_id = $1', [id]);
        const micros = await pool.query('SELECT * FROM food_micronutrients WHERE food_id = $1', [id]);
        const portions = await pool.query('SELECT * FROM food_portions WHERE food_id = $1', [id]);
        const goals = await pool.query('SELECT * FROM food_goal_scores WHERE food_id = $1', [id]);
        const quality = await pool.query('SELECT * FROM food_quality_metrics WHERE food_id = $1', [id]);
        const allergens = await pool.query(`
            SELECT a.* FROM allergens a
            JOIN food_allergens fa ON a.allergen_id = fa.allergen_id
            WHERE fa.food_id = $1
        `, [id]);
        const tags = await pool.query(`
            SELECT t.* FROM food_tags t
            JOIN food_tag_map ftm ON t.tag_id = ftm.tag_id
            WHERE ftm.food_id = $1
        `, [id]);
        const interactions = await pool.query(`
            SELECT fi.*, f2.name as related_food_name
            FROM food_interactions fi
            JOIN foods f2 ON fi.related_food_id = f2.food_id
            WHERE fi.food_id = $1
        `, [id]);
        const substitutions = await pool.query(`
            SELECT fs.*, f2.name as substitute_name
            FROM food_substitutions fs
            JOIN foods f2 ON fs.substitute_food_id = f2.food_id
            WHERE fs.food_id = $1
        `, [id]);
        const prices = await pool.query('SELECT * FROM food_prices WHERE food_id = $1', [id]);
        const availability = await pool.query('SELECT * FROM food_availability WHERE food_id = $1', [id]);
        const mealSuitability = await pool.query(`
            SELECT fms.*, mt.name as meal_type_name
            FROM food_meal_suitability fms
            JOIN meal_types mt ON fms.meal_type_id = mt.meal_type_id
            WHERE fms.food_id = $1
        `, [id]);

        // If it's a recipe, get recipe data
        let recipe = null;
        if (food.rows[0].is_recipe) {
            const recipeResult = await pool.query('SELECT * FROM recipes WHERE food_id = $1', [id]);
            if (recipeResult.rows.length > 0) {
                const [ingredients, steps] = await Promise.all([
                    pool.query(`
                        SELECT ri.*, f.name as ingredient_name
                        FROM recipe_ingredients ri
                        JOIN foods f ON ri.food_id = f.food_id
                        WHERE ri.recipe_id = $1
                    `, [recipeResult.rows[0].recipe_id]),
                    pool.query('SELECT * FROM recipe_steps WHERE recipe_id = $1 ORDER BY step_number', [recipeResult.rows[0].recipe_id])
                ]);
                recipe = { ...recipeResult.rows[0], ingredients: ingredients.rows, steps: steps.rows };
            }
        }

        res.json({
            ...food.rows[0],
            macronutrients: macros.rows[0] || null,
            micronutrients: micros.rows[0] || null,
            portions: portions.rows,
            goal_scores: goals.rows[0] || null,
            quality_metrics: quality.rows[0] || null,
            allergens: allergens.rows,
            tags: tags.rows,
            interactions: interactions.rows,
            substitutions: substitutions.rows,
            prices: prices.rows,
            availability: availability.rows,
            meal_suitability: mealSuitability.rows,
            recipe
        });
    } catch (err) {
        console.error('Error fetching food:', err);
        require('fs').appendFileSync('error.log', new Date().toISOString() + ' GET /:id Error: ' + err.message + '\n' + err.stack + '\n\n');
        res.status(500).json({ error: err.message });
    }
});

// POST /api/foods — Create food with all related data
router.post('/', upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'video', maxCount: 1 }
]), async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const data = typeof req.body.data === 'string' ? JSON.parse(req.body.data) : req.body;
        const imageUrl = req.files?.image?.[0] ? req.files.image[0].path : null;
        const videoUrl = req.files?.video?.[0] ? req.files.video[0].path : null;

        // Insert food
        const foodResult = await client.query(`
      INSERT INTO foods (name, scientific_name, description, food_culture, food_type, category_id, is_recipe, is_active, image_url, video_url, in_season_months, price_per_kg_etb, price_per_portion_etb, budget_tier)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
      RETURNING food_id
    `, [
            data.name, data.scientific_name || null, data.description || null,
            data.food_culture || 'global', data.food_type || 'raw',
            data.category_id || null, data.is_recipe || false, data.is_active !== false,
            imageUrl, videoUrl, data.in_season_months || [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
            data.price_per_kg_etb || 0, data.price_per_portion_etb || 0, data.budget_tier || 'budget_friendly'
        ]);
        const foodId = foodResult.rows[0].food_id;

        // Insert macronutrients
        if (data.macronutrients) {
            const m = data.macronutrients;
            await client.query(`
        INSERT INTO food_macronutrients (food_id, calories_kcal, protein_g, carbs_g, fat_g, fiber_g, sugar_g, saturated_fat_g, trans_fat_g, cholesterol_mg)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      `, [foodId, m.calories_kcal || 0, m.protein_g || 0, m.carbs_g || 0, m.fat_g || 0, m.fiber_g || 0, m.sugar_g || 0, m.saturated_fat_g || 0, m.trans_fat_g || 0, m.cholesterol_mg || 0]);
        }

        // Insert micronutrients
        if (data.micronutrients) {
            const m = data.micronutrients;
            await client.query(`
        INSERT INTO food_micronutrients (food_id, sodium_mg, potassium_mg, calcium_mg, iron_mg, magnesium_mg, zinc_mg, phosphorus_mg, vitamin_a_mcg, vitamin_c_mg, vitamin_d_iu, vitamin_b12_mcg, folate_mcg)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
      `, [foodId, m.sodium_mg || 0, m.potassium_mg || 0, m.calcium_mg || 0, m.iron_mg || 0, m.magnesium_mg || 0, m.zinc_mg || 0, m.phosphorus_mg || 0, m.vitamin_a_mcg || 0, m.vitamin_c_mg || 0, m.vitamin_d_iu || 0, m.vitamin_b12_mcg || 0, m.folate_mcg || 0]);
        }

        // Insert portions
        if (data.portions && data.portions.length > 0) {
            for (const p of data.portions) {
                await client.query(`
          INSERT INTO food_portions (food_id, portion_name, grams_equivalent, is_default)
          VALUES ($1,$2,$3,$4)
        `, [foodId, p.portion_name, p.grams_equivalent, p.is_default || false]);
            }
        }

        // Insert goal scores
        if (data.goal_scores) {
            const g = data.goal_scores;
            await client.query(`
        INSERT INTO food_goal_scores (food_id, fat_loss_score, muscle_gain_score, endurance_score, heart_health_score, diabetes_score)
        VALUES ($1,$2,$3,$4,$5,$6)
      `, [foodId, g.fat_loss_score || 0, g.muscle_gain_score || 0, g.endurance_score || 0, g.heart_health_score || 0, g.diabetes_score || 0]);
        }

        // Insert quality metrics
        if (data.quality_metrics) {
            const q = data.quality_metrics;
            await client.query(`
        INSERT INTO food_quality_metrics (food_id, glycemic_index, glycemic_load, satiety_score, inflammation_score, nutrient_density_score, protein_quality_score)
        VALUES ($1,$2,$3,$4,$5,$6,$7)
      `, [foodId, q.glycemic_index || 0, q.glycemic_load || 0, q.satiety_score || 0, q.inflammation_score || 0, q.nutrient_density_score || 0, q.protein_quality_score || 0]);
        }

        // Insert allergens
        if (data.allergen_ids && data.allergen_ids.length > 0) {
            for (const aid of data.allergen_ids) {
                await client.query('INSERT INTO food_allergens (food_id, allergen_id) VALUES ($1,$2)', [foodId, aid]);
            }
        }

        // Insert tags
        if (data.tag_ids && data.tag_ids.length > 0) {
            for (const tid of data.tag_ids) {
                await client.query('INSERT INTO food_tag_map (food_id, tag_id) VALUES ($1,$2)', [foodId, tid]);
            }
        }

        // Insert meal suitability
        if (data.meal_suitability && data.meal_suitability.length > 0) {
            for (const ms of data.meal_suitability) {
                await client.query(`
          INSERT INTO food_meal_suitability (food_id, meal_type_id, suitability_score) VALUES ($1,$2,$3)
        `, [foodId, ms.meal_type_id, ms.suitability_score || 0]);
            }
        }

        // Insert interactions (pairings)
        if (data.interactions && data.interactions.length > 0) {
            for (const inter of data.interactions) {
                await client.query(`
          INSERT INTO food_interactions (food_id, related_food_id, rule_type, severity_score) VALUES ($1,$2,$3,$4)
        `, [foodId, inter.related_food_id, inter.rule_type || 'pairs_with', inter.severity_score || 1]);
            }
        }

        // If recipe, insert recipe + ingredients + steps
        if (data.is_recipe && data.recipe) {
            const r = data.recipe;
            const recipeResult = await client.query(`
        INSERT INTO recipes (food_id, servings, prep_time_min, cook_time_min, difficulty)
        VALUES ($1,$2,$3,$4,$5) RETURNING recipe_id
      `, [foodId, r.servings || 1, r.prep_time_min || 0, r.cook_time_min || 0, r.difficulty || 'easy']);
            const recipeId = recipeResult.rows[0].recipe_id;

            if (r.ingredients && r.ingredients.length > 0) {
                for (const ing of r.ingredients) {
                    await client.query(`
            INSERT INTO recipe_ingredients (recipe_id, food_id, quantity, unit, grams_equivalent, role)
            VALUES ($1,$2,$3,$4,$5,$6)
          `, [recipeId, ing.food_id, ing.quantity, ing.unit, ing.grams_equivalent || 0, ing.role || 'base']);
                }
            }

            if (r.steps && r.steps.length > 0) {
                for (let i = 0; i < r.steps.length; i++) {
                    await client.query(`
            INSERT INTO recipe_steps (recipe_id, step_number, instruction, duration_minutes)
            VALUES ($1,$2,$3,$4)
          `, [recipeId, i + 1, r.steps[i].instruction, r.steps[i].duration_minutes || 0]);
                }
            }
        }

        await client.query('COMMIT');
        res.status(201).json({ food_id: foodId, message: 'Food created successfully' });
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('Error creating food:', err);
        res.status(500).json({ error: err.message });
    } finally {
        client.release();
    }
});

// PUT /api/foods/:id — Update food
router.put('/:id', upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'video', maxCount: 1 }
]), async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const { id } = req.params;
        const data = typeof req.body.data === 'string' ? JSON.parse(req.body.data) : req.body;

        // Update food basic info
        const updates = [];
        const vals = [];
        let idx = 1;
        const fields = ['name', 'scientific_name', 'description', 'food_culture', 'food_type', 'category_id', 'is_recipe', 'is_active', 'in_season_months', 'price_per_kg_etb', 'price_per_portion_etb', 'budget_tier'];
        for (const f of fields) {
            if (data[f] !== undefined) {
                updates.push(`${f} = $${idx}`);
                vals.push(data[f] === '' ? null : data[f]);
                idx++;
            }
        }

        if (req.files?.image?.[0]) {
            updates.push(`image_url = $${idx}`);
            vals.push(req.files.image[0].path);
            idx++;
        }
        if (req.files?.video?.[0]) {
            updates.push(`video_url = $${idx}`);
            vals.push(req.files.video[0].path);
            idx++;
        }

        updates.push(`updated_at = NOW()`);

        if (updates.length > 1) {
            vals.push(id);
            await client.query(`UPDATE foods SET ${updates.join(', ')} WHERE food_id = $${idx}`, vals);
        }

        // Upsert macronutrients
        if (data.macronutrients) {
            const m = data.macronutrients;
            await client.query(`
        INSERT INTO food_macronutrients (food_id, calories_kcal, protein_g, carbs_g, fat_g, fiber_g, sugar_g, saturated_fat_g, trans_fat_g, cholesterol_mg)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        ON CONFLICT (food_id) DO UPDATE SET
          calories_kcal=$2, protein_g=$3, carbs_g=$4, fat_g=$5, fiber_g=$6, sugar_g=$7, saturated_fat_g=$8, trans_fat_g=$9, cholesterol_mg=$10
      `, [id, m.calories_kcal || 0, m.protein_g || 0, m.carbs_g || 0, m.fat_g || 0, m.fiber_g || 0, m.sugar_g || 0, m.saturated_fat_g || 0, m.trans_fat_g || 0, m.cholesterol_mg || 0]);
        }

        // Upsert micronutrients
        if (data.micronutrients) {
            const m = data.micronutrients;
            await client.query(`
        INSERT INTO food_micronutrients (food_id, sodium_mg, potassium_mg, calcium_mg, iron_mg, magnesium_mg, zinc_mg, phosphorus_mg, vitamin_a_mcg, vitamin_c_mg, vitamin_d_iu, vitamin_b12_mcg, folate_mcg)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
        ON CONFLICT (food_id) DO UPDATE SET
          sodium_mg=$2, potassium_mg=$3, calcium_mg=$4, iron_mg=$5, magnesium_mg=$6, zinc_mg=$7, phosphorus_mg=$8, vitamin_a_mcg=$9, vitamin_c_mg=$10, vitamin_d_iu=$11, vitamin_b12_mcg=$12, folate_mcg=$13
      `, [id, m.sodium_mg || 0, m.potassium_mg || 0, m.calcium_mg || 0, m.iron_mg || 0, m.magnesium_mg || 0, m.zinc_mg || 0, m.phosphorus_mg || 0, m.vitamin_a_mcg || 0, m.vitamin_c_mg || 0, m.vitamin_d_iu || 0, m.vitamin_b12_mcg || 0, m.folate_mcg || 0]);
        }

        // Replace portions
        if (data.portions) {
            await client.query('DELETE FROM food_portions WHERE food_id = $1', [id]);
            for (const p of data.portions) {
                await client.query(`
          INSERT INTO food_portions (food_id, portion_name, grams_equivalent, is_default)
          VALUES ($1,$2,$3,$4)
        `, [id, p.portion_name, p.grams_equivalent, p.is_default || false]);
            }
        }

        // Upsert goal scores
        if (data.goal_scores) {
            const g = data.goal_scores;
            await client.query(`
        INSERT INTO food_goal_scores (food_id, fat_loss_score, muscle_gain_score, endurance_score, heart_health_score, diabetes_score)
        VALUES ($1,$2,$3,$4,$5,$6)
        ON CONFLICT (food_id) DO UPDATE SET
          fat_loss_score=$2, muscle_gain_score=$3, endurance_score=$4, heart_health_score=$5, diabetes_score=$6
      `, [id, g.fat_loss_score || 0, g.muscle_gain_score || 0, g.endurance_score || 0, g.heart_health_score || 0, g.diabetes_score || 0]);
        }

        // Upsert quality metrics
        if (data.quality_metrics) {
            const q = data.quality_metrics;
            await client.query(`
        INSERT INTO food_quality_metrics (food_id, glycemic_index, glycemic_load, satiety_score, inflammation_score, nutrient_density_score, protein_quality_score)
        VALUES ($1,$2,$3,$4,$5,$6,$7)
        ON CONFLICT (food_id) DO UPDATE SET
          glycemic_index=$2, glycemic_load=$3, satiety_score=$4, inflammation_score=$5, nutrient_density_score=$6, protein_quality_score=$7
      `, [id, q.glycemic_index || 0, q.glycemic_load || 0, q.satiety_score || 0, q.inflammation_score || 0, q.nutrient_density_score || 0, q.protein_quality_score || 0]);
        }

        // Replace allergens
        if (data.allergen_ids) {
            await client.query('DELETE FROM food_allergens WHERE food_id = $1', [id]);
            for (const aid of data.allergen_ids) {
                await client.query('INSERT INTO food_allergens (food_id, allergen_id) VALUES ($1,$2)', [id, aid]);
            }
        }

        // Replace tags
        if (data.tag_ids) {
            await client.query('DELETE FROM food_tag_map WHERE food_id = $1', [id]);
            for (const tid of data.tag_ids) {
                await client.query('INSERT INTO food_tag_map (food_id, tag_id) VALUES ($1,$2)', [id, tid]);
            }
        }

        // Replace meal suitability
        if (data.meal_suitability) {
            await client.query('DELETE FROM food_meal_suitability WHERE food_id = $1', [id]);
            for (const ms of data.meal_suitability) {
                await client.query(`
          INSERT INTO food_meal_suitability (food_id, meal_type_id, suitability_score) VALUES ($1,$2,$3)
        `, [id, ms.meal_type_id, ms.suitability_score || 0]);
            }
        }

        // Replace interactions (pairings)
        if (data.interactions) {
            await client.query("DELETE FROM food_interactions WHERE food_id = $1 AND rule_type = 'pairs_with'", [id]);
            for (const inter of data.interactions) {
                await client.query(`
          INSERT INTO food_interactions (food_id, related_food_id, rule_type, severity_score) VALUES ($1,$2,$3,$4)
        `, [id, inter.related_food_id, inter.rule_type || 'pairs_with', inter.severity_score || 1]);
            }
        }

        await client.query('COMMIT');
        res.json({ message: 'Food updated successfully' });
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('Error updating food:', err);
        res.status(500).json({ error: err.message });
    } finally {
        client.release();
    }
});

// DELETE /api/foods/:id — Hard delete
router.delete('/:id', async (req, res) => {
    try {
        const result = await pool.query('DELETE FROM foods WHERE food_id = $1 RETURNING name', [req.params.id]);
        if (result.rows.length === 0) return res.status(404).json({ error: 'Food not found' });
        return res.json({ message: `Permanently deleted "${result.rows[0].name}"` });
    } catch (err) {
        console.error('Error deleting food:', err);
        res.status(500).json({ error: err.message });
    }
});

// ===== ALLERGENS AND TAGS FOR SPECIFIC FOOD =====

// GET allergens for a food
router.get('/:id/allergens', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT a.* FROM allergens a
            JOIN food_allergens fa ON a.allergen_id = fa.allergen_id
            WHERE fa.food_id = $1
        `, [req.params.id]);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ADD allergen to food
router.post('/:id/allergens', async (req, res) => {
    try {
        await pool.query(
            'INSERT INTO food_allergens (food_id, allergen_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [req.params.id, req.body.allergen_id]
        );
        res.status(201).json({ message: 'Allergen added to food' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// REMOVE allergen from food
router.delete('/:id/allergens/:allergen_id', async (req, res) => {
    try {
        await pool.query(
            'DELETE FROM food_allergens WHERE food_id = $1 AND allergen_id = $2',
            [req.params.id, req.params.allergen_id]
        );
        res.json({ message: 'Allergen removed from food' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET tags for a food
router.get('/:id/tags', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT t.* FROM food_tags t
            JOIN food_tag_map ft ON t.tag_id = ft.tag_id
            WHERE ft.food_id = $1
        `, [req.params.id]);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ADD tag to food
router.post('/:id/tags', async (req, res) => {
    try {
        await pool.query(
            'INSERT INTO food_tag_map (food_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [req.params.id, req.body.tag_id]
        );
        res.status(201).json({ message: 'Tag added to food' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// REMOVE tag from food
router.delete('/:id/tags/:tag_id', async (req, res) => {
    try {
        await pool.query(
            'DELETE FROM food_tag_map WHERE food_id = $1 AND tag_id = $2',
            [req.params.id, req.params.tag_id]
        );
        res.json({ message: 'Tag removed from food' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
