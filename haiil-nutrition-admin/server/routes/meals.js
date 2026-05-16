const router = require('express').Router();
const pool = require('../db');

// ===== MEAL TYPES =====

// GET /api/meals/types
router.get('/types', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM meal_types ORDER BY name');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/meals/types
router.post('/types', async (req, res) => {
    try {
        const result = await pool.query('INSERT INTO meal_types (name) VALUES ($1) RETURNING *', [req.body.name]);
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/meals/types/:id
router.delete('/types/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM meal_types WHERE meal_type_id = $1', [req.params.id]);
        res.json({ message: 'Meal type deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ===== MEAL TEMPLATES =====

// GET /api/meals/templates
router.get('/templates', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM meal_templates ORDER BY created_at DESC');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/meals/templates
router.post('/templates', async (req, res) => {
    try {
        const { meal_type, protein_category, carb_category, fat_category, vegetable_category } = req.body;
        const result = await pool.query(`
      INSERT INTO meal_templates (meal_type, protein_category, carb_category, fat_category, vegetable_category)
      VALUES ($1,$2,$3,$4,$5) RETURNING *
    `, [meal_type, protein_category, carb_category, fat_category, vegetable_category]);
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/meals/templates/:id
router.put('/templates/:id', async (req, res) => {
    try {
        const { meal_type, protein_category, carb_category, fat_category, vegetable_category } = req.body;
        const result = await pool.query(`
      UPDATE meal_templates SET meal_type=$1, protein_category=$2, carb_category=$3, fat_category=$4, vegetable_category=$5
      WHERE template_id=$6 RETURNING *
    `, [meal_type, protein_category, carb_category, fat_category, vegetable_category, req.params.id]);
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/meals/templates/:id
router.delete('/templates/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM meal_templates WHERE template_id = $1', [req.params.id]);
        res.json({ message: 'Template deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
