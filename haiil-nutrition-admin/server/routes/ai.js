const express = require('express');
const router = express.Router();
const pool = require('../db');
const aiService = require('../services/ai');

// POST /api/ai/score-food
router.post('/score-food', async (req, res) => {
    try {
        const { foodData } = req.body;
        if (!foodData) return res.status(400).json({ error: 'foodData is required' });
        
        // 1. Call AI Service
        const aiData = await aiService.generateFoodScores(foodData);
        
        res.json(aiData);
    } catch (err) {
        console.error('AI Score Error:', err);
        res.status(500).json({ error: err.message });
    }
});

// POST /api/ai/suggest-combo
router.post('/suggest-combo', async (req, res) => {
    try {
        const { prompt } = req.body;
        if (!prompt) return res.status(400).json({ error: 'Prompt is required' });
        
        // 1. Fetch available foods (lightweight)
        const foods = await pool.query(`
            SELECT f.food_id, f.name, m.calories_kcal, m.protein_g
            FROM foods f
            LEFT JOIN food_macronutrients m ON f.food_id = m.food_id
            WHERE f.is_active = true
            LIMIT 200
        `);
        
        // 2. Call AI Service
        const aiData = await aiService.generateCombo(prompt, foods.rows);
        
        res.json(aiData);
    } catch (err) {
        console.error('AI Combo Error:', err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
