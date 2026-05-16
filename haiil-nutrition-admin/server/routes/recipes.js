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
        SELECT ri.*, f.name as ingredient_name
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

        // Get all ingredients with their macros
        const ingredients = await pool.query(`
      SELECT ri.grams_equivalent, fm.*
      FROM recipe_ingredients ri
      JOIN food_macronutrients fm ON ri.food_id = fm.food_id
      WHERE ri.recipe_id = $1
    `, [req.params.id]);

        // Calculate total nutrition (nutrients are per 100g, so scale by grams)
        const totals = { calories_kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0, sugar_g: 0, sodium_mg: 0 };
        for (const ing of ingredients.rows) {
            const scale = (ing.grams_equivalent || 0) / 100;
            totals.calories_kcal += (ing.calories_kcal || 0) * scale;
            totals.protein_g += (ing.protein_g || 0) * scale;
            totals.carbs_g += (ing.carbs_g || 0) * scale;
            totals.fat_g += (ing.fat_g || 0) * scale;
            totals.fiber_g += (ing.fiber_g || 0) * scale;
            totals.sugar_g += (ing.sugar_g || 0) * scale;
        }

        // Per serving
        const perServing = {};
        for (const k of Object.keys(totals)) {
            perServing[k] = Math.round((totals[k] / servings) * 100) / 100;
        }

        // Upsert into recipe_nutrition_summary
        await pool.query(`
      INSERT INTO recipe_nutrition_summary (recipe_id, calories_kcal, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      ON CONFLICT (recipe_id) DO UPDATE SET
        calories_kcal=$2, protein_g=$3, carbs_g=$4, fat_g=$5, fiber_g=$6, sugar_g=$7, sodium_mg=$8
    `, [req.params.id, perServing.calories_kcal, perServing.protein_g, perServing.carbs_g, perServing.fat_g, perServing.fiber_g, perServing.sugar_g, perServing.sodium_mg]);

        res.json({ per_serving: perServing, total: totals, servings });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
