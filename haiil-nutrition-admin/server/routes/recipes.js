const router = require('express').Router();
const pool = require('../db');

// GET /api/recipes
router.get('/', async (req, res) => {
    try {
        const result = await pool.query(`
      SELECT r.*, f.name as food_name, f.image_url, f.description
      FROM recipes r
      JOIN foods f ON r.food_id = f.food_id
      ORDER BY f.created_at DESC
    `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/recipes/:id
router.get('/:id', async (req, res) => {
    try {
        const recipe = await pool.query(`
      SELECT r.*, f.name as food_name, f.image_url, f.description, f.video_url
      FROM recipes r
      JOIN foods f ON r.food_id = f.food_id
      WHERE r.recipe_id = $1
    `, [req.params.id]);
        if (recipe.rows.length === 0) return res.status(404).json({ error: 'Recipe not found' });

        const [ingredients, steps, summary] = await Promise.all([
            pool.query(`
        SELECT ri.*, f.name as ingredient_name, f.price_per_kg_etb, f.price_per_portion_etb
        FROM recipe_ingredients ri
        JOIN foods f ON ri.food_id = f.food_id
        WHERE ri.recipe_id = $1
      `, [req.params.id]),
            pool.query('SELECT * FROM recipe_steps WHERE recipe_id = $1 ORDER BY step_number', [req.params.id]),
            pool.query('SELECT * FROM recipe_nutrition_summary WHERE recipe_id = $1', [req.params.id])
        ]);

        res.json({
            ...recipe.rows[0],
            ingredients: ingredients.rows,
            steps: steps.rows,
            nutrition_summary: summary.rows[0] || null
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/recipes/:id/ingredients
router.put('/:id/ingredients', async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        await client.query('DELETE FROM recipe_ingredients WHERE recipe_id = $1', [req.params.id]);
        const { ingredients } = req.body;
        for (const ing of ingredients) {
            await client.query(`
        INSERT INTO recipe_ingredients (recipe_id, food_id, quantity, unit, grams_equivalent, role)
        VALUES ($1,$2,$3,$4,$5,$6)
      `, [req.params.id, ing.food_id, ing.quantity, ing.unit, ing.grams_equivalent || 0, ing.role || 'base']);
        }
        await client.query('COMMIT');
        res.json({ message: 'Ingredients updated' });
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    } finally {
        client.release();
    }
});

// PUT /api/recipes/:id/steps — Replace all steps
router.put('/:id/steps', async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        await client.query('DELETE FROM recipe_steps WHERE recipe_id = $1', [req.params.id]);
        const { steps } = req.body;
        for (let i = 0; i < steps.length; i++) {
            await client.query(`
        INSERT INTO recipe_steps (recipe_id, step_number, instruction, duration_minutes)
        VALUES ($1,$2,$3,$4)
      `, [req.params.id, i + 1, steps[i].instruction, steps[i].duration_minutes || 0]);
        }
        await client.query('COMMIT');
        res.json({ message: 'Steps updated' });
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    } finally {
        client.release();
    }
});

// POST /api/recipes/:id/calculate-nutrition — Calculate nutrition from ingredients
router.post('/:id/calculate-nutrition', async (req, res) => {
    try {
        // Get recipe + servings
        const recipe = await pool.query('SELECT * FROM recipes WHERE recipe_id = $1', [req.params.id]);
        if (recipe.rows.length === 0) return res.status(404).json({ error: 'Recipe not found' });
        const servings = recipe.rows[0].servings || 1;

        // Get all ingredients with their macros and prices
        const ingredients = await pool.query(`
      SELECT ri.grams_equivalent, fm.*, f.price_per_kg_etb, f.price_per_portion_etb
      FROM recipe_ingredients ri
      JOIN food_macronutrients fm ON ri.food_id = fm.food_id
      LEFT JOIN foods f ON ri.food_id = f.food_id
      WHERE ri.recipe_id = $1
    `, [req.params.id]);

        // Calculate total nutrition and cost
        const totals = { calories_kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0, sugar_g: 0, sodium_mg: 0 };
        let totalCostETB = 0;

        for (const ing of ingredients.rows) {
            const scale = (ing.grams_equivalent || 0) / 100;
            totals.calories_kcal += (ing.calories_kcal || 0) * scale;
            totals.protein_g += (ing.protein_g || 0) * scale;
            totals.carbs_g += (ing.carbs_g || 0) * scale;
            totals.fat_g += (ing.fat_g || 0) * scale;
            totals.fiber_g += (ing.fiber_g || 0) * scale;
            totals.sugar_g += (ing.sugar_g || 0) * scale;

            const priceKg = ing.price_per_kg_etb || (ing.price_per_portion_etb ? ing.price_per_portion_etb * 10 : 0);
            totalCostETB += ((ing.grams_equivalent || 0) / 1000) * priceKg;
        }

        // Per serving
        const perServing = {};
        for (const k of Object.keys(totals)) {
            perServing[k] = Math.round((totals[k] / servings) * 100) / 100;
        }

        const costPerServingETB = Math.round((totalCostETB / servings) * 100) / 100;

        // Upsert into recipe_nutrition_summary
        await pool.query(`
      INSERT INTO recipe_nutrition_summary (recipe_id, calories_kcal, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      ON CONFLICT (recipe_id) DO UPDATE SET
        calories_kcal=$2, protein_g=$3, carbs_g=$4, fat_g=$5, fiber_g=$6, sugar_g=$7, sodium_mg=$8
    `, [req.params.id, perServing.calories_kcal, perServing.protein_g, perServing.carbs_g, perServing.fat_g, perServing.fiber_g, perServing.sugar_g, perServing.sodium_mg]);

        res.json({
            per_serving: perServing,
            total: totals,
            servings,
            cost: {
                total_cost_etb: Math.round(totalCostETB * 100) / 100,
                cost_per_serving_etb: costPerServingETB
            }
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/recipes — Create new recipe (and food entry)
router.post('/', async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const { name, description, category_id, servings = 1, prep_time_min = 0, cook_time_min = 0, difficulty = 'easy', image_url } = req.body;

        // 1. Create food entry
        const foodRes = await client.query(`
            INSERT INTO foods (name, description, category_id, is_recipe, is_active, food_type, image_url)
            VALUES ($1, $2, $3, true, true, 'cooked', $4)
            RETURNING food_id
        `, [name, description, category_id || null, image_url || null]);
        const foodId = foodRes.rows[0].food_id;

        // 2. Create recipe entry
        const recipeRes = await client.query(`
            INSERT INTO recipes (food_id, servings, prep_time_min, cook_time_min, difficulty)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING recipe_id
        `, [foodId, servings, prep_time_min, cook_time_min, difficulty]);
        
        await client.query('COMMIT');
        res.status(201).json({ recipe_id: recipeRes.rows[0].recipe_id, food_id: foodId, message: 'Recipe created' });
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    } finally {
        client.release();
    }
});

// PUT /api/recipes/:id — Update recipe metadata
router.put('/:id', async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const { name, description, category_id, servings, prep_time_min, cook_time_min, difficulty, image_url } = req.body;

        // Get food_id
        const recipeRes = await client.query('SELECT food_id FROM recipes WHERE recipe_id = $1', [req.params.id]);
        if (recipeRes.rows.length === 0) throw new Error('Recipe not found');
        const foodId = recipeRes.rows[0].food_id;

        // Update food
        await client.query(`
            UPDATE foods SET 
                name = COALESCE($1, name),
                description = COALESCE($2, description),
                category_id = COALESCE($3, category_id),
                image_url = COALESCE($4, image_url),
                updated_at = NOW()
            WHERE food_id = $5
        `, [name, description, category_id, image_url, foodId]);

        // Update recipe
        await client.query(`
            UPDATE recipes SET 
                servings = COALESCE($1, servings),
                prep_time_min = COALESCE($2, prep_time_min),
                cook_time_min = COALESCE($3, cook_time_min),
                difficulty = COALESCE($4, difficulty)
            WHERE recipe_id = $5
        `, [servings, prep_time_min, cook_time_min, difficulty, req.params.id]);

        await client.query('COMMIT');
        res.json({ message: 'Recipe updated' });
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    } finally {
        client.release();
    }
});

// DELETE /api/recipes/:id
router.delete('/:id', async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const recipeRes = await client.query('SELECT food_id FROM recipes WHERE recipe_id = $1', [req.params.id]);
        if (recipeRes.rows.length > 0) {
            // Deleting the food will cascade delete the recipe, ingredients, steps, etc.
            await client.query('DELETE FROM foods WHERE food_id = $1', [recipeRes.rows[0].food_id]);
        }
        await client.query('COMMIT');
        res.json({ message: 'Recipe deleted' });
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    } finally {
        client.release();
    }
});

module.exports = router;
