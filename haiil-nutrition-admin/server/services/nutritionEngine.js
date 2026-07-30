const pool = require('../db');
const aiService = require('./ai');

class NutritionEngine {
  static calculateBMR(weight_kg, height_cm, age, gender) {
    let bmr = (10 * weight_kg) + (6.25 * height_cm) - (5 * age);
    return gender === 'female' ? bmr - 161 : bmr + 5;
  }

  static getActivityMultiplier(fitness_level) {
    if (fitness_level <= 2) return 1.2;
    if (fitness_level <= 4) return 1.375;
    if (fitness_level <= 6) return 1.55;
    if (fitness_level <= 8) return 1.725;
    return 1.9;
  }

  static getMacroSplit(dietary_preference, goal) {
    // Returns [proteinPct, carbPct, fatPct]
    if (dietary_preference === 'keto') return [0.25, 0.05, 0.70];
    if (dietary_preference === 'high_protein' || goal === 'muscle_gain') return [0.40, 0.35, 0.25];
    return [0.30, 0.40, 0.30]; // balanced
  }

  static calculateDailyTargets(profile) {
    const bmr = this.calculateBMR(profile.weight_kg, profile.height_cm, profile.age, profile.gender);
    const tdee = bmr * this.getActivityMultiplier(profile.fitness_level);
    
    let targetCalories = tdee;
    if (profile.goal === 'fat_loss') targetCalories -= 500;
    else if (profile.goal === 'muscle_gain') targetCalories += 300;

    targetCalories = Math.round(targetCalories / 50) * 50;

    const [pPct, cPct, fPct] = this.getMacroSplit(profile.dietary_preference, profile.goal);
    
    // Protein constraint based on science: 1.6 to 2.4 g/kg
    let protein_g = Math.round((targetCalories * pPct) / 4);
    const minProtein = profile.goal === 'fat_loss' ? 2.2 * profile.weight_kg : 1.8 * profile.weight_kg;
    if (protein_g < minProtein) protein_g = Math.round(minProtein);
    
    const fat_g = Math.round((targetCalories * fPct) / 9);
    const remainingCals = targetCalories - (protein_g * 4) - (fat_g * 9);
    const carbs_g = Math.round(Math.max(0, remainingCals) / 4);

    return { calories: targetCalories, protein: protein_g, carbs: carbs_g, fat: fat_g };
  }

  static async selectFoodsForMeal(client, profile, mealType, targetCals, targetProtein) {
    // Fetch valid foods from DB
    let query = `
      SELECT f.food_id, f.name, f.food_type, m.calories_kcal, m.protein_g, m.carbs_g, m.fat_g 
      FROM foods f
      JOIN food_macronutrients m ON f.food_id = m.food_id
      WHERE f.is_active = true AND m.calories_kcal > 0
    `;
    
    const res = await client.query(query);
    let foods = res.rows;

    // VERY basic greedy selection for this version
    // We pick a protein base, a carb base, and a fat/veggie base
    const proteins = foods.filter(f => f.protein_g > 15);
    const carbs = foods.filter(f => f.carbs_g > 20 && f.protein_g < 10);
    const others = foods.filter(f => f.calories_kcal < 100);

    const randomPick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    
    let pFood = randomPick(proteins) || randomPick(foods);
    let cFood = randomPick(carbs) || randomPick(foods);
    let vFood = randomPick(others) || randomPick(foods);

    // Calculate portion sizes to roughly hit targets
    const pMultiplier = (targetProtein * 0.8) / (pFood.protein_g || 1);
    
    return [
      { food: pFood, quantity: 1, serving_size_g: Math.round(100 * pMultiplier) },
      { food: cFood, quantity: 1, serving_size_g: Math.round(100 * 1.5) },
      { food: vFood, quantity: 1, serving_size_g: 100 }
    ];
  }

  static async generateMultiDayPlan(userId, numDays = 14) {
    const client = await pool.connect();
    try {
      const userRes = await client.query('SELECT * FROM user_health_profiles WHERE user_id = $1', [userId]);
      if (userRes.rows.length === 0) throw new Error('User health profile not found');
      
      const profile = userRes.rows[0];
      const targets = this.calculateDailyTargets(profile);
      
      // Phase 1: Actor (Math Engine) generates all raw days
      const rawMathPlans = [];
      const mealSplits = {
        'breakfast': { cal: 0.30, p: 0.25 },
        'lunch': { cal: 0.40, p: 0.40 },
        'dinner': { cal: 0.30, p: 0.35 }
      };

      let baseDate = new Date();
      for (let dayOffset = 1; dayOffset <= numDays; dayOffset++) {
        let d = new Date(baseDate);
        d.setDate(d.getDate() + dayOffset);
        let targetDate = d.toISOString().split('T')[0];
        
        let dailyMeals = [];
        for (const [mealType, split] of Object.entries(mealSplits)) {
          const mCals = targets.calories * split.cal;
          const mPro = targets.protein * split.p;
          const items = await this.selectFoodsForMeal(client, profile, mealType, mCals, mPro);
          items.forEach(i => i.mealType = mealType);
          dailyMeals.push(...items);
        }
        
        rawMathPlans.push({
          date: targetDate,
          meals: dailyMeals,
          ai_chef_notes: null
        });
      }

      // Phase 2: Critic (AI Review)
      let finalPlans = await aiService.reviewAndRefineMultiDayPlan(rawMathPlans, profile);
      const isOptimized = finalPlans !== rawMathPlans;
      
      if (!Array.isArray(finalPlans) || finalPlans.length !== rawMathPlans.length) {
         finalPlans = rawMathPlans; // Fallback to math if AI failed to return correct structure
      }

      // Phase 3: Validation & Save
      await client.query('BEGIN');
      
      for (const plan of finalPlans) {
        // Create Plan record
        const planRes = await client.query(`
          INSERT INTO user_meal_plans (user_id, target_date, total_calories, total_protein_g, total_carbs_g, total_fat_g, ai_chef_notes, ai_optimization_status)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          RETURNING plan_id
        `, [
          userId, plan.date, targets.calories, targets.protein, targets.carbs, targets.fat,
          plan.ai_chef_notes || null, isOptimized ? 'ai_optimized' : 'math_only'
        ]);
        
        const planId = planRes.rows[0].plan_id;

        for (const item of plan.meals) {
          const m = item.serving_size_g / 100;
          await client.query(`
            INSERT INTO user_meal_plan_items (plan_id, meal_type, food_id, quantity, serving_size_g, calories, protein_g, carbs_g, fat_g)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          `, [
            planId, item.mealType, item.food.food_id, item.quantity, item.serving_size_g,
            Math.round(item.food.calories_kcal * m), Math.round(item.food.protein_g * m),
            Math.round(item.food.carbs_g * m), Math.round(item.food.fat_g * m)
          ]);
        }
      }

      await client.query('COMMIT');
      return { success: true, daysGenerated: numDays, targets, optimized: isOptimized };
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('Error generating multi-day plan:', err);
      throw err;
    } finally {
      client.release();
    }
  }
}

module.exports = NutritionEngine;
