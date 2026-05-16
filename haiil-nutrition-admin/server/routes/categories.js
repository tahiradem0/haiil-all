const router = require('express').Router();
const pool = require('../db');

// GET /api/categories
router.get('/', async (req, res) => {
    try {
        const result = await pool.query(`
      SELECT c.*, p.name as parent_name,
        (SELECT COUNT(*) FROM foods WHERE category_id = c.category_id) as food_count
      FROM food_categories c
      LEFT JOIN food_categories p ON c.parent_id = p.category_id
      ORDER BY c.level, c.name
    `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/categories
router.post('/', async (req, res) => {
    try {
        const { name, parent_id, level } = req.body;
        const result = await pool.query(
            'INSERT INTO food_categories (name, parent_id, level) VALUES ($1,$2,$3) RETURNING *',
            [name, parent_id || null, level || 0]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/categories/:id
router.put('/:id', async (req, res) => {
    try {
        const { name, parent_id, level } = req.body;
        const result = await pool.query(
            'UPDATE food_categories SET name=$1, parent_id=$2, level=$3 WHERE category_id=$4 RETURNING *',
            [name, parent_id || null, level || 0, req.params.id]
        );
        if (result.rows.length === 0) return res.status(404).json({ error: 'Category not found' });
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/categories/:id
router.delete('/:id', async (req, res) => {
    try {
        const result = await pool.query('DELETE FROM food_categories WHERE category_id=$1 RETURNING name', [req.params.id]);
        if (result.rows.length === 0) return res.status(404).json({ error: 'Category not found' });
        res.json({ message: `Deleted "${result.rows[0].name}"` });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
