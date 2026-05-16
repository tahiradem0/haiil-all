const router = require('express').Router();
const pool = require('../db');

// GET /api/interactions
router.get('/', async (req, res) => {
    try {
        const result = await pool.query(`
      SELECT fi.*, f1.name as food_name, f2.name as related_food_name
      FROM food_interactions fi
      JOIN foods f1 ON fi.food_id = f1.food_id
      JOIN foods f2 ON fi.related_food_id = f2.food_id
      ORDER BY fi.severity_score DESC
    `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/interactions
router.post('/', async (req, res) => {
    try {
        const { food_id, related_food_id, rule_type, reason, severity_score, time_gap_minutes } = req.body;
        const result = await pool.query(`
      INSERT INTO food_interactions (food_id, related_food_id, rule_type, reason, severity_score, time_gap_minutes)
      VALUES ($1,$2,$3,$4,$5,$6) RETURNING *
    `, [food_id, related_food_id, rule_type, reason, severity_score || 0, time_gap_minutes || 0]);
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/interactions/:id
router.delete('/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM food_interactions WHERE interaction_id = $1', [req.params.id]);
        res.json({ message: 'Interaction deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
