const router = require('express').Router();
const pool = require('../db');

// ===== FOOD PRICES =====

// GET /api/regional/prices
router.get('/prices', async (req, res) => {
    try {
        const result = await pool.query(`
      SELECT fp.*, f.name as food_name
      FROM food_prices fp
      JOIN foods f ON fp.food_id = f.food_id
      ORDER BY fp.last_updated DESC
    `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/regional/prices
router.post('/prices', async (req, res) => {
    try {
        const { food_id, region, avg_price_per_kg } = req.body;
        const result = await pool.query(`
      INSERT INTO food_prices (food_id, region, avg_price_per_kg) VALUES ($1,$2,$3) RETURNING *
    `, [food_id, region, avg_price_per_kg]);
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/regional/prices/:id
router.delete('/prices/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM food_prices WHERE price_id = $1', [req.params.id]);
        res.json({ message: 'Price deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ===== FOOD AVAILABILITY =====

// GET /api/regional/availability
router.get('/availability', async (req, res) => {
    try {
        const result = await pool.query(`
      SELECT fa.*, f.name as food_name
      FROM food_availability fa
      JOIN foods f ON fa.food_id = f.food_id
      ORDER BY fa.region
    `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/regional/availability
router.post('/availability', async (req, res) => {
    try {
        const { food_id, region, availability_score, market_type } = req.body;
        const result = await pool.query(`
      INSERT INTO food_availability (food_id, region, availability_score, market_type)
      VALUES ($1,$2,$3,$4) RETURNING *
    `, [food_id, region, availability_score, market_type]);
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/regional/availability/:foodId/:region
router.delete('/availability/:foodId/:region', async (req, res) => {
    try {
        await pool.query('DELETE FROM food_availability WHERE food_id = $1 AND region = $2', [req.params.foodId, req.params.region]);
        res.json({ message: 'Availability deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
