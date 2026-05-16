const router = require('express').Router();
const pool = require('../db');

// ===== ALLERGENS =====

// GET /api/safety/allergens
router.get('/allergens', async (req, res) => {
    try {
        const result = await pool.query(`
      SELECT a.*, (SELECT COUNT(*) FROM food_allergens WHERE allergen_id = a.allergen_id) as food_count
      FROM allergens a ORDER BY a.name
    `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/safety/allergens
router.post('/allergens', async (req, res) => {
    try {
        const result = await pool.query('INSERT INTO allergens (name) VALUES ($1) RETURNING *', [req.body.name]);
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/safety/allergens/:id
router.delete('/allergens/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM allergens WHERE allergen_id = $1', [req.params.id]);
        res.json({ message: 'Allergen deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ===== TAGS =====

// GET /api/safety/tags
router.get('/tags', async (req, res) => {
    try {
        const result = await pool.query(`
      SELECT t.*, (SELECT COUNT(*) FROM food_tag_map WHERE tag_id = t.tag_id) as food_count
      FROM food_tags t ORDER BY t.name
    `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/safety/tags
router.post('/tags', async (req, res) => {
    try {
        const result = await pool.query('INSERT INTO food_tags (name) VALUES ($1) RETURNING *', [req.body.name]);
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/safety/tags/:id
router.delete('/tags/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM food_tags WHERE tag_id = $1', [req.params.id]);
        res.json({ message: 'Tag deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
