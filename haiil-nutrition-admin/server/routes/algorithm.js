const express = require('express');
const router = express.Router();
const pool = require('../db');
const scheduler = require('../services/scheduler');
const NutritionEngine = require('../services/nutritionEngine');

// GET /api/algorithm/settings -> fetch cron time
router.get('/settings', async (req, res) => {
  try {
    const r = await pool.query("SELECT setting_value FROM system_settings WHERE setting_key = 'algorithm_run_time'");
    res.json({ runTime: r.rows[0]?.setting_value || '18:00' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/algorithm/settings -> update cron time
router.put('/settings', async (req, res) => {
  try {
    const { runTime } = req.body;
    await pool.query(
      "INSERT INTO system_settings (setting_key, setting_value) VALUES ('algorithm_run_time', $1) ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value", 
      [runTime]
    );
    // Restart scheduler with new time
    scheduler.startScheduler();
    res.json({ message: 'Settings updated and scheduler restarted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/algorithm/trigger-all -> Trigger algorithm for all users instantly
router.post('/trigger-all', async (req, res) => {
    try {
        // Run asynchronously
        scheduler.runNutritionEngine();
        res.json({ message: 'Algorithm triggered for all users in the background.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/algorithm/test-user/:userId -> Test generating plan for specific user
router.post('/test-user/:userId', async (req, res) => {
  try {
    const result = await NutritionEngine.generateMultiDayPlan(req.params.userId, 1);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/algorithm/users -> list users for testing
router.get('/users', async (req, res) => {
  try {
    const r = await pool.query('SELECT u.user_id, u.name, u.email, u.gym_name, p.goal FROM users u JOIN user_health_profiles p ON u.user_id = p.user_id');
    res.json(r.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
