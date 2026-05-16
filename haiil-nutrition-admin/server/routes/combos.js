const router = require('express').Router();
const pool = require('../db');

// GET all meal combos with aggregated macros
router.get('/', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT c.*,
                   COALESCE(json_agg(
                       json_build_object(
                           'food_id', f.food_id,
                           'name', f.name,
                           'image_url', f.image_url,
                           'food_type', f.food_type,
                           'calories_kcal', COALESCE(m.calories_kcal, 0),
                           'protein_g', COALESCE(m.protein_g, 0),
                           'carbs_g', COALESCE(m.carbs_g, 0),
                           'fat_g', COALESCE(m.fat_g, 0),
                           'fiber_g', COALESCE(m.fiber_g, 0)
                       )
                   ) FILTER (WHERE f.food_id IS NOT NULL), '[]') as items,
                   COALESCE(SUM(m.calories_kcal), 0) as total_calories,
                   COALESCE(SUM(m.protein_g), 0) as total_protein,
                   COALESCE(SUM(m.carbs_g), 0) as total_carbs,
                   COALESCE(SUM(m.fat_g), 0) as total_fat,
                   COALESCE(SUM(m.fiber_g), 0) as total_fiber
            FROM meal_combos c
            LEFT JOIN meal_combo_items ci ON c.combo_id = ci.combo_id
            LEFT JOIN foods f ON ci.food_id = f.food_id
            LEFT JOIN food_macronutrients m ON f.food_id = m.food_id
            GROUP BY c.combo_id
            ORDER BY c.created_at DESC
        `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET single meal combo
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await pool.query(`
            SELECT c.*,
                   COALESCE(json_agg(
                       json_build_object(
                           'food_id', f.food_id,
                           'name', f.name,
                           'image_url', f.image_url,
                           'food_type', f.food_type,
                           'calories_kcal', COALESCE(m.calories_kcal, 0),
                           'protein_g', COALESCE(m.protein_g, 0),
                           'carbs_g', COALESCE(m.carbs_g, 0),
                           'fat_g', COALESCE(m.fat_g, 0),
                           'fiber_g', COALESCE(m.fiber_g, 0)
                       )
                   ) FILTER (WHERE f.food_id IS NOT NULL), '[]') as items,
                   COALESCE(SUM(m.calories_kcal), 0) as total_calories,
                   COALESCE(SUM(m.protein_g), 0) as total_protein,
                   COALESCE(SUM(m.carbs_g), 0) as total_carbs,
                   COALESCE(SUM(m.fat_g), 0) as total_fat,
                   COALESCE(SUM(m.fiber_g), 0) as total_fiber
            FROM meal_combos c
            LEFT JOIN meal_combo_items ci ON c.combo_id = ci.combo_id
            LEFT JOIN foods f ON ci.food_id = f.food_id
            LEFT JOIN food_macronutrients m ON f.food_id = m.food_id
            WHERE c.combo_id = $1
            GROUP BY c.combo_id
        `, [id]);

        if (result.rows.length === 0) return res.status(404).json({ error: 'Combo not found' });
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// CREATE meal combo
router.post('/', async (req, res) => {
    const client = await pool.connect();
    try {
        const { name, description, food_ids } = req.body;
        await client.query('BEGIN');
        const comboRes = await client.query(
            'INSERT INTO meal_combos (name, description) VALUES ($1, $2) RETURNING combo_id',
            [name, description]
        );
        const combo_id = comboRes.rows[0].combo_id;
        if (food_ids && food_ids.length > 0) {
            for (const fid of food_ids) {
                await client.query('INSERT INTO meal_combo_items (combo_id, food_id) VALUES ($1, $2)', [combo_id, fid]);
            }
        }
        await client.query('COMMIT');
        res.status(201).json({ combo_id, message: 'Meal combo created successfully' });
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    } finally {
        client.release();
    }
});

// UPDATE meal combo
router.put('/:id', async (req, res) => {
    const client = await pool.connect();
    try {
        const { id } = req.params;
        const { name, description, food_ids } = req.body;
        await client.query('BEGIN');
        await client.query('UPDATE meal_combos SET name = $1, description = $2 WHERE combo_id = $3', [name, description, id]);
        await client.query('DELETE FROM meal_combo_items WHERE combo_id = $1', [id]);
        if (food_ids && food_ids.length > 0) {
            for (const fid of food_ids) {
                await client.query('INSERT INTO meal_combo_items (combo_id, food_id) VALUES ($1, $2)', [id, fid]);
            }
        }
        await client.query('COMMIT');
        res.json({ message: 'Meal combo updated successfully' });
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    } finally {
        client.release();
    }
});

// DELETE meal combo
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query('DELETE FROM meal_combos WHERE combo_id = $1', [id]);
        res.json({ message: 'Meal combo deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
