const router = require('express').Router();
const pool = require('../db');

// GET /api/exercise-categories
router.get('/', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM exercise_categories ORDER BY sort_order, name'
        );
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/exercise-categories
router.post('/', async (req, res) => {
    const { name, icon, description, sort_order } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });
    try {
        const result = await pool.query(
            `INSERT INTO exercise_categories (name, icon, description, sort_order)
             VALUES ($1, $2, $3, $4) RETURNING *`,
            [name, icon || '💪', description || '', sort_order || 0]
        );
        res.json(result.rows[0]);
    } catch (err) {
        if (err.code === '23505') return res.status(409).json({ error: 'Category already exists' });
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/exercise-categories/:id
router.put('/:id', async (req, res) => {
    const { name, icon, description, sort_order } = req.body;
    try {
        const result = await pool.query(
            `UPDATE exercise_categories SET name=$1, icon=$2, description=$3, sort_order=$4
             WHERE category_id=$5 RETURNING *`,
            [name, icon, description, sort_order, req.params.id]
        );
        if (result.rows.length === 0) return res.status(404).json({ error: 'Not found' });
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/exercise-categories/:id
router.delete('/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM exercise_categories WHERE category_id=$1', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
