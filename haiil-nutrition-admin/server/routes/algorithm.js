const express = require('express');
const router = express.Router();
const pool = require('../db');
const scheduler = require('../services/scheduler');
const NutritionEngine = require('../services/nutritionEngine');
const NutritionBridge = require('../services/nutritionBridge');

// The backend is the single authoritative nutrition engine. The legacy local
// engine is only available when an operator explicitly opts in for a
// deployment where admin -> backend networking is unavailable.
const ALLOW_LEGACY_FALLBACK = process.env.ALLOW_LEGACY_NUTRITION_FALLBACK === 'true';

function backendUnavailable(res, engineError) {
  if (ALLOW_LEGACY_FALLBACK) return false;
  res.set('X-Nutrition-Engine', 'unavailable');
  res.status(503).json({
    error: engineError?.message || 'Authoritative backend nutrition engine is unreachable.',
    engine: 'unavailable',
    hint: 'Start the backend or set ALLOW_LEGACY_NUTRITION_FALLBACK=true to opt into the flagged legacy fallback.',
  });
  return true;
}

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

// GET /api/algorithm/fasting-season -> Get global Ethiopian fasting season setting
router.get('/fasting-season', async (req, res) => {
  try {
    const r = await pool.query("SELECT setting_value FROM system_settings WHERE setting_key = 'ethiopian_fasting_season'");
    res.json({
      season: r.rows[0]?.setting_value || 'weekly',
      options: [
        { id: 'weekly', label: 'Standard Weekly Fasting (ረቡዕና ዓርብ ጾም)', sub: 'Wednesday & Friday Vegan, other days regular' },
        { id: 'hudadi', label: 'Great Lent (Hudadi / 55 Days Series Fasting)', sub: '55 Consecutive Days 100% Vegan (ዓቢይ ጾም)' },
        { id: 'filseta', label: 'Filseta Fast (16 Days Series Fasting)', sub: '16 Days 100% Vegan in August (ፍልሰታ)' },
        { id: 'nebiyat', label: 'Advent Fast (43 Days Series Fasting)', sub: '43 Days 100% Vegan (ጾመ ነቢያት)' },
        { id: 'ramadan', label: 'Ramadan Muslim Fasting (ረመዳን)', sub: '2 Daily Meals: Suhoor (Fajr) & Iftar (Sunset)' },
        { id: 'none', label: 'No Fasting Season (ዘመነ ፍስክ / Fasika)', sub: 'All proteins allowed daily across all days' }
      ]
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/algorithm/fasting-season -> Update global Ethiopian fasting season
router.put('/fasting-season', async (req, res) => {
  try {
    const { season } = req.body;
    await pool.query(
      "INSERT INTO system_settings (setting_key, setting_value) VALUES ('ethiopian_fasting_season', $1) ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value",
      [season || 'weekly']
    );
    res.json({ success: true, season, message: `Ethiopian Fasting Season updated to: ${season}` });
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
    const result = await NutritionBridge.generatePlan(req.params.userId, req.body?.date || null);
    res.set('X-Nutrition-Engine', 'backend');
    res.json(result);
  } catch (err) {
    if (err.backendRejected) {
      return res.status(err.httpStatus || 400).json({ error: err.message });
    }
    if (backendUnavailable(res, err)) return;
    console.warn('Authoritative backend unavailable for test-user; using flagged local fallback:', err.message);
    try {
      const result = await NutritionEngine.generateMultiDayPlan(req.params.userId, 1);
      res.set('X-Nutrition-Engine', 'local_fallback');
      res.json({ ...result, engine: 'local_fallback', warning: err.message });
    } catch (fallbackErr) {
      res.status(503).json({ error: fallbackErr.message || err.message });
    }
  }
});

// GET /api/algorithm/users -> list users for testing
router.get('/users', async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT u.user_id, u.name, u.email, u.phone, 
             COALESCE(p.gym_name, 'Iron Wolf Fitness') as gym_name, 
             COALESCE(p.goal, 'muscle_gain') as goal 
      FROM app_users u 
      LEFT JOIN user_profiles p ON u.user_id = p.user_id
      ORDER BY u.created_at DESC
      LIMIT 50
    `);
    res.json(r.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/algorithm/simulate -> Simulate meal plan generation for any custom profile
router.post('/simulate', async (req, res) => {
  try {
    const bridged = await NutritionBridge.simulatePlan(req.body || {});
    res.set('X-Nutrition-Engine', 'backend');
    return res.json(bridged);
  } catch (err) {
    if (err.backendRejected) {
      return res.status(err.httpStatus || 400).json({ error: err.message });
    }
    if (backendUnavailable(res, err)) return;
    console.warn('Authoritative backend unavailable for simulate; using flagged local fallback:', err.message);
  }
  res.set('X-Nutrition-Engine', 'local_fallback');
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
      allergies: req.body.allergies || [],
      date: req.body.date,
      target_date: req.body.date
    };

    const isFastingToday = NutritionEngine.isFastingApplicable(profile.restrictions, req.body.date);
    if (isFastingToday && !profile.restrictions.some(r => r.toLowerCase() === 'fasting')) {
      profile.restrictions.push('fasting');
    }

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
      engine: 'local_fallback',
      warning: 'Authoritative backend engine was unreachable; legacy local engine output.',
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
      const uRes = await client.query('SELECT user_id FROM app_users WHERE phone = $1 OR email = $1', [phone]);
      if (uRes.rows[0]) targetUserId = uRes.rows[0].user_id;
    }

    if (!targetUserId) {
      return res.status(400).json({ error: 'User ID or Phone is required' });
    }

    const targetDateStr = (date ? (typeof date === 'string' ? date.split('T')[0] : new Date(date).toISOString().split('T')[0]) : new Date().toISOString().split('T')[0]);

    // Authoritative path: regenerate the member's plan with the backend engine.
    try {
      await NutritionBridge.generatePlan(targetUserId, targetDateStr);
      res.set('X-Nutrition-Engine', 'backend');
      return res.json({
        success: true,
        message: 'Meal plan generated and assigned with the authoritative nutrition engine.',
        engine: 'backend',
      });
    } catch (bridged) {
      if (bridged.backendRejected) {
        return res.status(bridged.httpStatus || 400).json({ error: bridged.message });
      }
      if (backendUnavailable(res, bridged)) return;
      console.warn('Authoritative backend unavailable for assignment; using flagged local fallback:', bridged.message);
      res.set('X-Nutrition-Engine', 'local_fallback');
    }

    // Clean existing meal plan for this user and date with exact date precision
    const existing = await client.query(
      `SELECT id FROM "MealPlan" WHERE "userId"::text = $1::text AND date = $2::date`,
      [targetUserId, targetDateStr]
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
      VALUES ($1, $2, $3::date, $4, $5, $6, $7, NOW(), NOW())
    `, [planId, targetUserId, targetDateStr, Math.round(totalCals), Math.round(totalP * 10) / 10, Math.round(totalC * 10) / 10, Math.round(totalF * 10) / 10]);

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

    res.json({
      success: true,
      message: 'Meal plan assigned to user successfully!',
      planId,
      engine: 'local_fallback',
    });
  } catch (err) {
    console.error('Error assigning plan:', err);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// PUT /api/algorithm/swap -> Persist a food swap directly to the PostgreSQL MealPlan & MealPlanItem
router.put('/swap', async (req, res) => {
  try {
    const bridged = await NutritionBridge.swap(req.body || {});
    res.set('X-Nutrition-Engine', 'backend');
    return res.json(bridged);
  } catch (err) {
    if (err.backendRejected) {
      return res.status(err.httpStatus || 400).json({ error: err.message });
    }
    if (backendUnavailable(res, err)) return;
    console.warn('Authoritative backend unavailable for swap; using flagged local fallback:', err.message);
    res.set('X-Nutrition-Engine', 'local_fallback');
  }
  const client = await pool.connect();
  try {
    const { userId, contact, date, mealPeriod, oldFoodId, oldFoodName, newFood } = req.body;
    if (!newFood) {
      return res.status(400).json({ error: 'newFood payload is required' });
    }

    let targetUserId = userId;
    if (!targetUserId && contact) {
      const uRes = await client.query('SELECT user_id FROM app_users WHERE email = $1 OR phone = $1', [contact]);
      if (uRes.rows[0]) targetUserId = uRes.rows[0].user_id;
    }

    if (!targetUserId) {
      return res.status(400).json({ error: 'User ID or Contact required' });
    }

    const targetDateStr = (date ? (typeof date === 'string' ? date.split('T')[0] : new Date(date).toISOString().split('T')[0]) : new Date().toISOString().split('T')[0]);

    // Find the MealPlan with exact date precision
    const planRes = await client.query(
      `SELECT id FROM "MealPlan" WHERE "userId"::text = $1::text AND date = $2::date LIMIT 1`,
      [targetUserId, targetDateStr]
    );

    const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    let newFoodId = newFood.foodId || newFood.food_id || newFood.id;
    if (!newFoodId || !UUID_REGEX.test(newFoodId)) {
      const cleanName = (newFood.name || '').replace(/\(.*\)/, '').trim().toLowerCase();
      const foodSearch = await client.query('SELECT food_id FROM foods WHERE LOWER(name) LIKE $1 LIMIT 1', [`%${cleanName}%`]);
      if (foodSearch.rows[0]?.food_id && UUID_REGEX.test(foodSearch.rows[0].food_id)) {
        newFoodId = foodSearch.rows[0].food_id;
      } else {
        return res.status(400).json({
          error: 'No valid swap: selected food is not part of the active verified catalog.',
        });
      }
    }

    let planId;
    if (planRes.rows.length === 0) {
      // Auto-initialize the MealPlan for this user and date so swapping saves permanently
      planId = require('crypto').randomUUID();
      const newItemId = require('crypto').randomUUID();

      await client.query(`
        INSERT INTO "MealPlan" (id, "userId", date, "totalCalories", "totalProtein", "totalCarbs", "totalFat", "createdAt", "updatedAt")
        VALUES ($1, $2, $3::date, $4, $5, $6, $7, NOW(), NOW())
      `, [
        planId,
        targetUserId,
        targetDateStr,
        Math.round(newFood.calories || 500),
        Math.round((newFood.protein || 20) * 10) / 10,
        Math.round((newFood.carbs || 60) * 10) / 10,
        Math.round((newFood.fat || 15) * 10) / 10
      ]);

      await client.query(`
        INSERT INTO "MealPlanItem" (id, "mealPlanId", "mealType", "foodId", "foodName", "portionName", quantity, calories, protein, carbs, fat, "vehicleType")
        VALUES ($1, $2, $3, $4::uuid, $5, $6, 1, $7, $8, $9, $10, $11)
      `, [
        newItemId,
        planId,
        cleanPeriod,
        newFoodId,
        newFood.name,
        newFood.servingSize || newFood.portionName || '1 plate',
        Math.round(newFood.calories || 0),
        Math.round((newFood.protein || 0) * 10) / 10,
        Math.round((newFood.carbs || 0) * 10) / 10,
        Math.round((newFood.fat || 0) * 10) / 10,
        newFood.vehicleType || 'none'
      ]);

      return res.json({
        success: true,
        message: 'Meal plan initialized and dish swapped successfully!',
        planId,
        updatedItemId: newItemId,
        dailyTotals: {
          calories: Math.round(newFood.calories || 0),
          protein: Math.round((newFood.protein || 0) * 10) / 10,
          carbs: Math.round((newFood.carbs || 0) * 10) / 10,
          fat: Math.round((newFood.fat || 0) * 10) / 10
        }
      });
    }

    planId = planRes.rows[0].id;
    const cleanPeriod = (mealPeriod || 'breakfast').toLowerCase();

    // Find the item to replace
    let itemQuery = `
      SELECT id FROM "MealPlanItem" 
      WHERE "mealPlanId" = $1 AND LOWER("mealType") = $2
    `;
    const params = [planId, cleanPeriod];

    if (oldFoodId) {
      itemQuery += ` AND (id = $3 OR "foodId"::text = $3)`;
      params.push(oldFoodId);
    } else if (oldFoodName) {
      itemQuery += ` AND LOWER("foodName") LIKE $3`;
      params.push(`%${oldFoodName.toLowerCase().trim()}%`);
    }

    itemQuery += ` LIMIT 1`;
    let itemRes = await client.query(itemQuery, params);

    if (itemRes.rows.length === 0) {
      const fallbackItemRes = await client.query(
        `SELECT id FROM "MealPlanItem" WHERE "mealPlanId" = $1 AND LOWER("mealType") = $2 LIMIT 1`,
        [planId, cleanPeriod]
      );
      itemRes = fallbackItemRes;
    }

    const targetItemId = itemRes.rows[0]?.id || require('crypto').randomUUID();

    if (itemRes.rows.length === 0) {
      // If item was not yet in MealPlanItem, insert it cleanly
      await client.query(`
        INSERT INTO "MealPlanItem" (id, "mealPlanId", "mealType", "foodId", "foodName", "portionName", quantity, calories, protein, carbs, fat, "vehicleType")
        VALUES ($1, $2, $3, $4::uuid, $5, $6, 1, $7, $8, $9, $10, $11)
      `, [
        targetItemId,
        planId,
        cleanPeriod,
        newFoodId,
        newFood.name,
        newFood.servingSize || newFood.portionName || '1 plate (350g)',
        Math.round(newFood.calories || 0),
        Math.round((newFood.protein || 0) * 10) / 10,
        Math.round((newFood.carbs || 0) * 10) / 10,
        Math.round((newFood.fat || 0) * 10) / 10,
        newFood.vehicleType || 'none'
      ]);
    } else {
      // Update the MealPlanItem
      await client.query(`
        UPDATE "MealPlanItem"
        SET "foodId" = $1::uuid,
            "foodName" = $2,
            calories = $3,
            protein = $4,
            carbs = $5,
            fat = $6,
            "portionName" = $7,
            "vehicleType" = $8
        WHERE id = $9
      `, [
        newFoodId,
        newFood.name,
        Math.round(newFood.calories || 0),
        Math.round((newFood.protein || 0) * 10) / 10,
        Math.round((newFood.carbs || 0) * 10) / 10,
        Math.round((newFood.fat || 0) * 10) / 10,
        newFood.servingSize || newFood.portionName || '1 plate (350g)',
        newFood.vehicleType || 'none',
        targetItemId
      ]);
    }

    // Recalculate MealPlan totals
    const totalsRes = await client.query(`
      SELECT COALESCE(SUM(calories), 0) as total_cals,
             COALESCE(SUM(protein), 0) as total_p,
             COALESCE(SUM(carbs), 0) as total_c,
             COALESCE(SUM(fat), 0) as total_f
      FROM "MealPlanItem"
      WHERE "mealPlanId" = $1
    `, [planId]);

    const totals = totalsRes.rows[0];
    await client.query(`
      UPDATE "MealPlan"
      SET "totalCalories" = $1,
          "totalProtein" = $2,
          "totalCarbs" = $3,
          "totalFat" = $4,
          "updatedAt" = NOW()
      WHERE id = $5
    `, [
      Math.round(parseFloat(totals.total_cals)),
      Math.round(parseFloat(totals.total_p) * 10) / 10,
      Math.round(parseFloat(totals.total_c) * 10) / 10,
      Math.round(parseFloat(totals.total_f) * 10) / 10,
      planId
    ]);

    res.json({
      success: true,
      message: 'Meal swapped and persisted successfully in PostgreSQL!',
      planId,
      updatedItemId: targetItemId,
      dailyTotals: {
        calories: Math.round(parseFloat(totals.total_cals)),
        protein: Math.round(parseFloat(totals.total_p) * 10) / 10,
        carbs: Math.round(parseFloat(totals.total_c) * 10) / 10,
        fat: Math.round(parseFloat(totals.total_f) * 10) / 10
      }
    });
  } catch (err) {
    console.error('Error swapping meal:', err);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// GET /api/algorithm/swap-options -> Dynamically fetch culturally authentic swap alternatives from PostgreSQL
router.get('/swap-options', async (req, res) => {
  try {
    const bridged = await NutritionBridge.swapOptions(req.query || {});
    res.set('X-Nutrition-Engine', 'backend');
    return res.json(bridged);
  } catch (err) {
    if (err.backendRejected) {
      return res.status(err.httpStatus || 400).json({ error: err.message });
    }
    if (backendUnavailable(res, err)) return;
    console.warn('Authoritative backend unavailable for swap-options; using flagged local fallback:', err.message);
    res.set('X-Nutrition-Engine', 'local_fallback');
  }
  const client = await pool.connect();
  try {
    const { mealPeriod, foodId, contact, userId, date } = req.query;
    let targetUserId = userId;
    if (!targetUserId && contact) {
      const uRes = await client.query('SELECT user_id FROM app_users WHERE email = $1 OR phone = $1', [contact]);
      if (uRes.rows[0]) targetUserId = uRes.rows[0].user_id;
    }

    let restrictions = [];
    if (targetUserId) {
      const pRes = await client.query('SELECT restrictions FROM user_profiles WHERE user_id = $1', [targetUserId]);
      if (pRes.rows[0] && Array.isArray(pRes.rows[0].restrictions)) {
        restrictions = pRes.rows[0].restrictions;
      }
    }

    const planDate = date ? new Date(date) : new Date();
    const isFastingDay = NutritionEngine.isFastingApplicable(restrictions, planDate);
    const isHalal = restrictions.some(r => String(r).toLowerCase().includes('halal'));
    const isVegan = restrictions.some(r => String(r).toLowerCase().includes('vegan'));

    const cleanPeriod = (mealPeriod || 'lunch').toLowerCase();
    const isBreakfast = cleanPeriod.includes('breakfast');

    // Query active foods with nutritional profiles
    const query = `
      SELECT 
        f.food_id,
        f.name,
        f.meal_type,
        f.budget_tier,
        f.price_per_portion_etb,
        f.image_url,
        fm.calories_kcal as calories,
        fm.protein_g as protein,
        fm.carbs_g as carbs,
        fm.fat_g as fat,
        fp.portion_name as portion_name
      FROM foods f
      LEFT JOIN food_macronutrients fm ON f.food_id = fm.food_id
      LEFT JOIN (
        SELECT DISTINCT ON (food_id) food_id, portion_name
        FROM food_portions
      ) fp ON f.food_id = fp.food_id
      WHERE f.is_active = true
        AND to_jsonb(f)->>'menu_role' IN ('main_prepared','simple_addon','drinkable')
      ORDER BY f.name ASC
    `;

    const allFoodsRes = await client.query(query);
    let candidateFoods = allFoodsRes.rows;

    // Filter out the current food
    if (foodId) {
      candidateFoods = candidateFoods.filter(f => f.food_id !== foodId && !f.name.toLowerCase().includes(foodId.toLowerCase()));
    }

    // Filter by meal type
    if (isBreakfast) {
      candidateFoods = candidateFoods.filter(f => {
        const lower = f.name.toLowerCase();
        return f.meal_type === 'breakfast' || f.meal_type === 'any' ||
          ['kinche', 'chechebsa', 'firfir', 'fitfit', 'ful', 'enkulal', 'egg', 'genfo', 'dabo', 'oat'].some(kw => lower.includes(kw));
      });
    } else {
      candidateFoods = candidateFoods.filter(f => {
        const lower = f.name.toLowerCase();
        return f.meal_type === 'lunch' || f.meal_type === 'dinner' || f.meal_type === 'any' ||
          ['wot', 'wat', 'tibs', 'shiro', 'misir', 'kik', 'gomen', 'tikil', 'salata', 'fosolia', 'injera'].some(kw => lower.includes(kw));
      });
    }

    // Fasting / Vegan filter (Wed/Fri or Vegan)
    if (isFastingDay || isVegan) {
      const animalKws = ['meat', 'beef', 'chicken', 'doro', 'siga', 'tibs', 'kitfo', 'kurt', 'qanta', 'egg', 'enkulal', 'milk', 'cheese', 'ayib', 'fish', 'asa', 'yogurt'];
      candidateFoods = candidateFoods.filter(f => {
        const lower = f.name.toLowerCase();
        return !animalKws.some(kw => lower.includes(kw));
      });
    }

    // Halal filter
    if (isHalal) {
      const porkKws = ['pork', 'bacon', 'ham', 'swine', 'lard'];
      candidateFoods = candidateFoods.filter(f => {
        const lower = f.name.toLowerCase();
        return !porkKws.some(kw => lower.includes(kw));
      });
    }

    // Map to standardized format with emojis
    const alternatives = candidateFoods.slice(0, 15).map(f => {
      const lower = f.name.toLowerCase();
      let emoji = '🍲';
      if (lower.includes('kinche') || lower.includes('porridge') || lower.includes('genfo')) emoji = '🥣';
      else if (lower.includes('egg') || lower.includes('enkulal')) emoji = '🍳';
      else if (lower.includes('chechebsa') || lower.includes('pancake')) emoji = '🥞';
      else if (lower.includes('injera') || lower.includes('fitfit')) emoji = '🫓';
      else if (lower.includes('salata') || lower.includes('salad')) emoji = '🥗';
      else if (lower.includes('gomen') || lower.includes('cabbage')) emoji = '🥬';
      else if (lower.includes('tibs') || lower.includes('meat') || lower.includes('siga')) emoji = '🥩';
      else if (lower.includes('doro') || lower.includes('chicken')) emoji = '🍗';
      else if (lower.includes('fish') || lower.includes('asa')) emoji = '🐟';

      let formattedName = f.name;
      // Pair with Injera for stews
      if (!isBreakfast && (lower.includes('wot') || lower.includes('wat') || lower.includes('shiro') || lower.includes('misir') || lower.includes('tibs')) && !lower.includes('injera')) {
        formattedName = `${f.name} (Served with Injera)`;
      }

      return {
        food_id: f.food_id,
        name: formattedName,
        calories: Math.round(Number(f.calories)),
        protein: Math.round(Number(f.protein) * 10) / 10,
        carbs: Math.round(Number(f.carbs) * 10) / 10,
        fat: Math.round(Number(f.fat) * 10) / 10,
        portionName: f.portion_name,
        price: f.price_per_portion_etb !== null && f.price_per_portion_etb !== undefined
          ? Number(f.price_per_portion_etb)
          : null,
        budget_tier: f.budget_tier || null,
        emoji,
        imageUrl: f.image_url
      };
    });

    res.json({
      success: true,
      engine: 'local_fallback',
      mealPeriod: cleanPeriod,
      isFastingDay: isFastingDay || isVegan,
      alternatives
    });
  } catch (err) {
    console.error('Error fetching swap options:', err);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

module.exports = router;
