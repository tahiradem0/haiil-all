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

// POST /api/algorithm/simulate -> Simulate meal plan generation for any custom profile
router.post('/simulate', async (req, res) => {
  const client = await pool.connect();
  try {
    const profile = {
      weight_kg: parseFloat(req.body.weight_kg) || 60,
      height_cm: parseFloat(req.body.height_cm) || 178,
      age: parseInt(req.body.age) || 21,
      gender: req.body.gender || 'male',
      goal: req.body.goal || 'muscle_gain',
      fitness_level: parseInt(req.body.fitness_level) || 4,
      meals_per_day: parseInt(req.body.meals_per_day) || 3,
      daily_budget: req.body.daily_budget || (parseFloat(req.body.budget_etb) <= 450 ? 'low' : (parseFloat(req.body.budget_etb) <= 800 ? 'medium' : 'high')),
      budget_etb: parseFloat(req.body.budget_etb) || 400,
      restrictions: Array.isArray(req.body.restrictions) ? req.body.restrictions : (req.body.restrictions ? [req.body.restrictions] : []),
      disliked_foods: req.body.disliked_foods || [],
      allergies: req.body.allergies || []
    };

    const targets = NutritionEngine.calculateDailyTargets(profile);
    const bmr = NutritionEngine.calculateBMR(profile.weight_kg, profile.height_cm, profile.age, profile.gender);
    const activityMultiplier = NutritionEngine.getActivityMultiplier(profile.fitness_level);
    const tdee = Math.round(bmr * activityMultiplier);

    const mealSplits = profile.meals_per_day === 4 ? {
      'Breakfast': { cal: 0.25, p: 0.25 },
      'Lunch': { cal: 0.35, p: 0.35 },
      'Snack': { cal: 0.15, p: 0.15 },
      'Dinner': { cal: 0.25, p: 0.25 }
    } : {
      'Breakfast': { cal: 0.30, p: 0.25 },
      'Lunch': { cal: 0.40, p: 0.40 },
      'Dinner': { cal: 0.30, p: 0.35 }
    };

    const dailyUsedFoods = [];
    const recentTracker = [];
    const meals = [];
    let dayTotalCal = 0, dayTotalP = 0, dayTotalC = 0, dayTotalF = 0, dayTotalFiber = 0, dayTotalLeucine = 0, dayTotalCost = 0, dayTotalWeightG = 0;

    for (const [mealName, split] of Object.entries(mealSplits)) {
      const targetCals = targets.calories * split.cal;
      const targetPro = targets.protein * split.p;

      const items = await NutritionEngine.selectFoodsForMeal(
        client,
        profile,
        mealName.toLowerCase(),
        targetCals,
        targetPro,
        recentTracker,
        dailyUsedFoods
      );

      let mealCal = 0, mealP = 0, mealC = 0, mealF = 0, mealFiber = 0, mealLeucine = 0, mealCost = 0, mealWeight = 0;

      items.forEach(i => {
        dailyUsedFoods.push(i.food.food_id);
        recentTracker.push(i.food.food_id);
        mealCal += i.calories;
        mealP += i.protein_g;
        mealC += i.carbs_g;
        mealF += i.fat_g;
        mealFiber += i.fiber_g;
        mealLeucine += i.leucine_g;
        mealCost += i.cost_etb;
        mealWeight += i.serving_size_g;
      });

      dayTotalCal += mealCal;
      dayTotalP += mealP;
      dayTotalC += mealC;
      dayTotalF += mealF;
      dayTotalFiber += mealFiber;
      dayTotalLeucine += mealLeucine;
      dayTotalCost += mealCost;
      dayTotalWeightG += mealWeight;

      meals.push({
        meal_name: mealName,
        target_calories: Math.round(targetCals),
        target_protein: Math.round(targetPro),
        items: items.map(i => ({
          food_id: i.food.food_id,
          name: i.food.name,
          image_url: i.food.image_url,
          quantity: i.quantity,
          serving_size_g: i.serving_size_g,
          calories: i.calories,
          protein_g: i.protein_g,
          carbs_g: i.carbs_g,
          fat_g: i.fat_g,
          fiber_g: i.fiber_g,
          leucine_g: i.leucine_g,
          cost_etb: i.cost_etb
        })),
        summary: {
          calories: mealCal,
          protein_g: Math.round(mealP * 10) / 10,
          carbs_g: Math.round(mealC * 10) / 10,
          fat_g: Math.round(mealF * 10) / 10,
          fiber_g: Math.round(mealFiber * 10) / 10,
          leucine_g: Math.round(mealLeucine * 10) / 10,
          cost_etb: mealCost,
          weight_g: mealWeight
        }
      });
    }

    res.json({
      profile,
      scientific_metrics: {
        bmr,
        activity_multiplier: activityMultiplier,
        tdee,
        target_calories: targets.calories,
        target_protein_g: targets.protein,
        target_carbs_g: targets.carbs,
        target_fat_g: targets.fat
      },
      daily_totals: {
        calories: dayTotalCal,
        protein_g: Math.round(dayTotalP * 10) / 10,
        carbs_g: Math.round(dayTotalC * 10) / 10,
        fat_g: Math.round(dayTotalF * 10) / 10,
        fiber_g: Math.round(dayTotalFiber * 10) / 10,
        leucine_g: Math.round(dayTotalLeucine * 10) / 10,
        total_weight_g: dayTotalWeightG,
        cost_etb: dayTotalCost,
        budget_etb: profile.budget_etb,
        budget_difference_etb: profile.budget_etb - dayTotalCost
      },
      meals
    });
  } catch (err) {
    console.error('Error simulating plan:', err);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// POST /api/algorithm/assign-plan -> Directly assign simulated or custom plan to a user
router.post('/assign-plan', async (req, res) => {
  const client = await pool.connect();
  try {
    const { userId, phone, date, meals, dailyTotals } = req.body;
    let targetUserId = userId;

    if (!targetUserId && phone) {
      const uRes = await client.query('SELECT user_id FROM users WHERE phone = $1 OR email = $1', [phone]);
      if (uRes.rows[0]) targetUserId = uRes.rows[0].user_id;
    }

    if (!targetUserId) {
      return res.status(400).json({ error: 'User ID or Phone is required' });
    }

    const planDate = date ? new Date(date) : new Date();
    planDate.setUTCHours(0, 0, 0, 0);
    const nextDay = new Date(planDate.getTime() + 86400000);

    // Clean existing meal plan for this user and date
    const existing = await client.query(
      `SELECT id FROM "MealPlan" WHERE "userId" = $1 AND date >= $2 AND date < $3`,
      [targetUserId, planDate, nextDay]
    );
    if (existing.rows.length > 0) {
      const pIds = existing.rows.map(r => r.id);
      await client.query(`DELETE FROM "MealPlanItem" WHERE "mealPlanId" = ANY($1)`, [pIds]);
      await client.query(`DELETE FROM "MealPlan" WHERE id = ANY($1)`, [pIds]);
    }

    const crypto = require('crypto');
    const planId = crypto.randomUUID();

    const totalCals = dailyTotals?.calories || (meals || []).reduce((s, m) => s + (m.summary?.calories || 0), 0);
    const totalP = dailyTotals?.protein_g || (meals || []).reduce((s, m) => s + (m.summary?.protein_g || 0), 0);
    const totalC = dailyTotals?.carbs_g || (meals || []).reduce((s, m) => s + (m.summary?.carbs_g || 0), 0);
    const totalF = dailyTotals?.fat_g || (meals || []).reduce((s, m) => s + (m.summary?.fat_g || 0), 0);

    await client.query(`
      INSERT INTO "MealPlan" (id, "userId", date, "totalCalories", "totalProtein", "totalCarbs", "totalFat", "createdAt", "updatedAt")
      VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
    `, [planId, targetUserId, planDate, Math.round(totalCals), Math.round(totalP * 10) / 10, Math.round(totalC * 10) / 10, Math.round(totalF * 10) / 10]);

    if (Array.isArray(meals)) {
      for (const m of meals) {
        const mealType = (m.meal_name || 'other').toLowerCase();
        for (const it of (m.items || [])) {
          await client.query(`
            INSERT INTO "MealPlanItem" (id, "mealPlanId", "mealType", "foodId", "foodName", "portionName", quantity, calories, protein, carbs, fat, "imageUrl")
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          `, [
            crypto.randomUUID(), planId, mealType, it.food_id, it.name,
            `${it.quantity} serving${it.quantity !== 1 ? 's' : ''}`, it.quantity, Math.round(it.calories),
            it.protein_g, it.carbs_g, it.fat_g, it.image_url || null
          ]);
        }
      }
    }

    res.json({ success: true, message: 'Meal plan assigned to user successfully!', planId });
  } catch (err) {
    console.error('Error assigning plan:', err);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

module.exports = router;
