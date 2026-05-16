const router = require('express').Router();
const pool = require('../db');

// GET /api/substitutions
router.get('/', async (req, res) => {
    try {
        const result = await pool.query(`
      SELECT fs.*, f1.name as food_name, f2.name as substitute_name
      FROM food_substitutions fs
      JOIN foods f1 ON fs.food_id = f1.food_id
      JOIN foods f2 ON fs.substitute_food_id = f2.food_id
      ORDER BY fs.priority_score DESC
    `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/substitutions
router.post('/', async (req, res) => {
    try {
        const { food_id, substitute_food_id, substitution_type, priority_score } = req.body;
        const result = await pool.query(`
      INSERT INTO food_substitutions (food_id, substitute_food_id, substitution_type, priority_score)
      VALUES ($1,$2,$3,$4) RETURNING *
    `, [food_id, substitute_food_id, substitution_type, priority_score || 0]);
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/substitutions/:foodId/:subId
router.delete('/:foodId/:subId', async (req, res) => {
    try {
        await pool.query('DELETE FROM food_substitutions WHERE food_id = $1 AND substitute_food_id = $2', [req.params.foodId, req.params.subId]);
        res.json({ message: 'Substitution deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
