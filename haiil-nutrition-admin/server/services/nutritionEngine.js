const pool = require('../db');
const aiService = require('./ai');

const MAX_PORTIONS = {
  'milk': 2, 'juice': 2, 'yogurt': 2, 'smoothie': 1,
  'egg': 4, 'chicken': 2, 'beef': 1.5, 'fish': 2, 'meat': 1.5,
  'bread': 3, 'rice': 2, 'injera': 2.5, 'pasta': 2, 'genfo': 2, 'kinche': 2,
  'shiro': 2, 'lentil': 2, 'bean': 2, 'azifa': 2
};

function getMaxPortions(foodName) {
  const lower = (foodName || '').toLowerCase();
  for (const [kw, max] of Object.entries(MAX_PORTIONS)) {
    if (lower.includes(kw)) return max;
  }
  return 3;
}

class NutritionEngine {
  static calculateBMR(weight_kg, height_cm, age, gender) {
    let bmr = (10 * weight_kg) + (6.25 * height_cm) - (5 * age);
    return gender?.toLowerCase() === 'female' ? bmr - 161 : bmr + 5;
  }

  static getActivityMultiplier(fitness_level) {
    if (fitness_level <= 2) return 1.2;
    if (fitness_level <= 4) return 1.375;
    if (fitness_level <= 6) return 1.55;
    if (fitness_level <= 8) return 1.725;
    return 1.9;
  }

  static isFastingDay(date) {
    if (!date) return false;
    let day;
    if (typeof date === 'string' && date.includes('-')) {
      const parts = date.split('T')[0].split('-');
      if (parts.length === 3) {
        const d = new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 12, 0, 0));
        day = d.getUTCDay();
      }
    }
    if (day === undefined) {
      const d = new Date(date);
      day = d.getDay();
    }
    return day === 3 || day === 5; // Wednesday (3) or Friday (5)
  }

  static isFastingApplicable(restrictions, date) {
    if (!restrictions || !Array.isArray(restrictions)) {
      restrictions = restrictions ? [restrictions] : [];
    }

    // 1. Strict Vegan / Vegetarian is plant-based on ALL 7 days
    const isStrictVegan = restrictions.some(r => {
      const s = String(r).toLowerCase();
      return s.includes('vegan') || s.includes('plant_based');
    });
    if (isStrictVegan) return true;

    // 2. Fasting / Tsom is plant-based ONLY on Wednesday (3) and Friday (5)
    const userWantsTsom = restrictions.some(r => {
      const s = String(r).toLowerCase();
      return s.includes('tsom') || (s.includes('fasting') && !s.includes('intermittent'));
    });
    if (userWantsTsom) {
      return this.isFastingDay(date);
    }

    return false;
  }

  static calculateDailyTargets(profile) {
    const bmr = this.calculateBMR(profile.weight_kg, profile.height_cm, profile.age, profile.gender);
    const tdee = bmr * this.getActivityMultiplier(profile.fitness_level || 5);
    
    let targetCalories = tdee;
    if (profile.goal === 'fat_loss') targetCalories = Math.max(1200, tdee - 500);
    else if (profile.goal === 'muscle_gain') targetCalories += 300;

    targetCalories = Math.round(targetCalories / 50) * 50;

    const targetDate = profile.target_date || profile.date;
    const isFastingOrVegan = this.isFastingApplicable(profile.restrictions, targetDate);

    let proteinMultiplier = 1.8;
    let fatPct = 0.25;

    if (profile.goal === 'muscle_gain') {
      proteinMultiplier = isFastingOrVegan ? 1.8 : 2.2;
      fatPct = 0.25;
    } else if (profile.goal === 'fat_loss') {
      proteinMultiplier = isFastingOrVegan ? 1.5 : 2.2;
      fatPct = isFastingOrVegan ? 0.22 : 0.30;
    }

    let protein_g = profile.weight_kg * proteinMultiplier;
    // Safety clamp: Protein calories <= 35% of total intake for fasting
    if ((protein_g * 4) > (targetCalories * 0.35)) {
      protein_g = (targetCalories * 0.30) / 4;
    }

    protein_g = Math.round(protein_g);
    const fat_g = Math.round((targetCalories * fatPct) / 9);
    const remainingCals = targetCalories - (protein_g * 4) - (fat_g * 9);
    const carbs_g = Math.round(Math.max(0, remainingCals) / 4);

    return { calories: targetCalories, protein: protein_g, carbs: carbs_g, fat: fat_g };
  }

  static async selectFoodsForMeal(client, profile, mealType, targetCals, targetProtein, recentTracker = [], dailyUsedFoods = []) {
    const res = await client.query(`
      SELECT f.food_id, f.name, f.food_type, f.food_culture,
             f.price_per_kg_etb, f.price_per_portion_etb, f.budget_tier,
             m.calories_kcal, m.protein_g, m.carbs_g, m.fat_g, m.fiber_g,
             COALESCE(gs.muscle_gain_score, 0.5) as muscle_gain_score,
             COALESCE(gs.fat_loss_score, 0.5) as fat_loss_score,
             COALESCE(qm.inflammation_score, 0) as inflammation_score
      FROM foods f
      JOIN food_macronutrients m ON f.food_id = m.food_id
      LEFT JOIN food_goal_scores gs ON f.food_id = gs.food_id
      LEFT JOIN food_quality_metrics qm ON f.food_id = qm.food_id
      WHERE f.is_active = true AND m.calories_kcal > 0
    `);
    let foods = res.rows;

    const lowerMealType = (mealType || '').toLowerCase();
    const restrictions = Array.isArray(profile.restrictions) ? profile.restrictions : [];
    const targetDate = profile.target_date || profile.date;
    const isFasting = this.isFastingApplicable(restrictions, targetDate);
    const isHalal = restrictions.some(r => String(r).toLowerCase().includes('halal'));
    const dailyBudget = (profile.daily_budget || 'medium').toLowerCase();

    // 1. Filter
    const eligible = foods.filter(f => {
      const lower = (f.name || '').toLowerCase();

      // Zero same-day duplicate for main foods (Injera allowed across lunch/dinner as vehicle)
      if (dailyUsedFoods.includes(f.food_id) && !lower.includes('injera')) {
        return false;
      }

      // Filter out raw cooking ingredients (e.g. raw chicken meat, raw kale leaves, raw pulses, raw whole egg)
      if (f.food_type === 'raw') {
        const readyToEat = ['banana', 'apple', 'orange', 'avocado', 'peanut', 'kolo', 'milk', 'yogurt', 'ergo', 'kurt', 'kitfo'];
        if (!readyToEat.some(kw => lower.includes(kw))) return false;
      }
      // Strictly ban raw whole eggs
      if (lower.includes('raw') && lower.includes('egg')) {
        return false;
      }

      // Fasting filter
      if (isFasting) {
        const nonVegan = ['chicken', 'beef', 'meat', 'tibs', 'kitfo', 'dulet', 'egg', 'enkulal', 'milk', 'yogurt', 'cheese', 'fish', 'sega', 'doro', 'kikil', 'kurt', 'ayib'];
        if (nonVegan.some(kw => lower.includes(kw))) return false;
      }

      // Halal filter
      if (isHalal) {
        const nonHalal = ['pork', 'bacon', 'ham', 'lard', 'swine'];
        if (nonHalal.some(kw => lower.includes(kw))) return false;
      }

      // Economic filter for low budget
      if (dailyBudget === 'low') {
        const luxuryMeats = ['kurt', 'kitfo', 'tibs', 'beef steak', 'doro wat', 'sega wat', 'key wat'];
        if (luxuryMeats.some(kw => lower.includes(kw))) return false;
        if (f.budget_tier === 'luxury') return false;
      }

      // BREAKFAST CULTURAL RULES:
      if (lowerMealType === 'breakfast') {
        // Strictly no lunch/dinner stews or heavy meats at breakfast
        const stewsAndMeats = ['wot', 'wat', 'tibs', 'kurt', 'kitfo', 'dulet', 'kikil', 'siga', 'doro', 'ye-bere', 'ye-beg', 'asa '];
        const isBreakfastException = lower.includes('firfir') || lower.includes('fitfit') || lower.includes('enkulal');
        if (!isBreakfastException && stewsAndMeats.some(kw => lower.includes(kw))) return false;

        // Must be authentic breakfast food (No raw legumes/pulses like raw mash/gibto at breakfast)
        const isBfItem = [
          'kinche', 'genfo', 'chechebsa', 'ful', 'firfir', 'fitfit', 'dabo', 'bread', 'oat', 'aja',
          'egg', 'enkulal', 'milk', 'wetet', 'ergo', 'yogurt', 'ambasha', 'tea', 'shay',
          'banana', 'apple', 'orange', 'avocado', 'peanut', 'telba'
        ].some(kw => lower.includes(kw));
        if (!isBfItem) return false;
      }

      // LUNCH & DINNER RULES:
      if (lowerMealType === 'lunch' || lowerMealType === 'dinner') {
        // No morning porridges at lunch/dinner
        const morningOnly = ['kinche', 'genfo', 'oatmeal', 'otmil', 'chechebsa'];
        if (morningOnly.some(kw => lower.includes(kw))) return false;
        // No sweet fruits in savory stews
        const sweetFruits = ['banana', 'apple', 'orange', 'papaya', 'mango'];
        if (sweetFruits.some(kw => lower.includes(kw))) return false;
      }

      return true;
    });

    // 2. Score
    const scored = eligible.map(f => {
      let score = 50;
      const lower = (f.name || '').toLowerCase();
      let rawGoal = profile.goal === 'muscle_gain' ? f.muscle_gain_score : f.fat_loss_score;
      if (rawGoal <= 1.0 && rawGoal > 0) rawGoal *= 100;
      score += (rawGoal * 0.25);

      if (f.food_culture === 'ethiopian') score += 15;
      else if (f.food_culture === 'global') score += 5;

      const isAnimal = ['chicken', 'meat', 'beef', 'egg', 'fish', 'milk', 'yogurt'].some(kw => lower.includes(kw));
      const leucine = f.protein_g * (isAnimal ? 0.088 : 0.065);
      if (leucine >= 1.5) score += 10;
      if (f.fiber_g >= 5) score += 5;
      if (['gomen', 'garlic', 'ginger', 'berbere', 'turmeric', 'tea'].some(kw => lower.includes(kw))) score += 5;

      // Economic budget efficiency boost
      if (dailyBudget === 'low') {
        const cheapStaples = ['shiro', 'misir', 'kik', 'egg', 'soybean', 'bean', 'fava', 'nifro', 'injera', 'dabo', 'ful', 'kinche'];
        if (cheapStaples.some(kw => lower.includes(kw))) score += 25;
        if (f.budget_tier === 'budget_friendly') score += 10;
      } else if (dailyBudget === 'medium') {
        const balancedStaples = ['shiro', 'misir', 'egg', 'fish', 'chicken', 'injera', 'dabo', 'kinche'];
        if (balancedStaples.some(kw => lower.includes(kw))) score += 10;
      }

      // Circadian & Cultural Meal-Role Timing Boost
      if (lowerMealType === 'breakfast') {
        if (isFasting) {
          if (['ful', 'kinche', 'chechebsa', 'firfir', 'fitfit', 'genfo', 'dabo'].some(kw => lower.includes(kw))) score += 40;
        } else {
          if (['enkulal', 'egg', 'kinche', 'chechebsa', 'ful', 'dabo'].some(kw => lower.includes(kw))) score += 40;
        }
      } else if (lowerMealType === 'lunch') {
        if (['wot', 'wat', 'tibs', 'shiro', 'misir', 'kik', 'doro', 'siga'].some(kw => lower.includes(kw))) score += 25;
        if (lower.includes('injera')) score += 35; // Injera is primary lunch staple
      } else if (lowerMealType === 'dinner') {
        if (['shiro', 'gomen', 'salata', 'fish', 'asa', 'misir', 'kik', 'fasolia'].some(kw => lower.includes(kw))) score += 25;
        if (lower.includes('injera')) score += 30; // Injera is primary dinner staple
      }

      const recentCount = recentTracker.filter(id => id === f.food_id).length;
      if (recentCount > 0) score -= (recentCount * 30);

      return { ...f, score: Math.max(0, Math.min(100, score)) };
    }).sort((a, b) => b.score - a.score);

    // 3. Candidate pool
    let proteinFoods = scored.filter(f => (f.protein_g / ((f.calories_kcal / 4) || 1)) > 0.20 || f.protein_g >= 10);
    let carbFoods = scored.filter(f => f.carbs_g >= 15 || f.name.toLowerCase().includes('injera') || f.name.toLowerCase().includes('rice'));

    // CULTURAL BREAKFAST RULE:
    // Enkulal Firfir and Ful are served standard with 2 Dabo!
    // They are already combined with bread; do NOT add separate White Bread (Dabo) or Fitfit.
    const isBreakfast = lowerMealType === 'breakfast';
    const topProteinIsFirfirOrFul = proteinFoods[0] && (
      proteinFoods[0].name.toLowerCase().includes('enkulal') ||
      proteinFoods[0].name.toLowerCase().includes('egg firfir') ||
      proteinFoods[0].name.toLowerCase().includes('ful')
    );

    const poolList = [];
    const used = new Set();
    const add = (item) => {
      if (item && !used.has(item.food_id)) {
        used.add(item.food_id);
        poolList.push(item);
      }
    };

    if (isBreakfast && topProteinIsFirfirOrFul) {
      // Egg Firfir or Ful served with 2 Dabo is already the complete breakfast!
      // Do not add standalone white bread, dabo, or fitfit to avoid redundant bread stacking.
      poolList.push(proteinFoods[0]);
    } else {
      if (proteinFoods[0]) add(proteinFoods[0]);
      if (carbFoods[0]) add(carbFoods[0]);
      if (proteinFoods[1]) add(proteinFoods[1]);
      if (carbFoods[1]) add(carbFoods[1]);
      for (const s of scored) {
        if (poolList.length >= 6) break;
        add(s);
      }
    }

    if (poolList.length === 0) return [];

    const mealItems = [];
    const createItem = (f, startQty = 1) => {
      const lower = (f.name || '').toLowerCase();
      // If Enkulal Firfir or Ful in breakfast, combine the standard 2 Dabo into this single complete item
      if (isBreakfast && (lower.includes('enkulal') || lower.includes('egg firfir'))) {
        return {
          food: {
            ...f,
            name: 'Egg Firfir (Served with 2 Dabo) - እንቁላል ፍርፍር በዳቦ',
            calories_kcal: 540,
            protein_g: 25,
            carbs_g: 64,
            fat_g: 21,
            price_per_portion_etb: 55
          },
          quantity: 1,
          maxQuantity: 1,
          isProteinSource: true,
          serving_size_g: 280,
          customName: 'Egg Firfir (Served with 2 Dabo) - እንቁላል ፍርፍር በዳቦ',
          portionName: '1 plate (with 2 Dabo)'
        };
      }
      if (isBreakfast && lower.includes('ful')) {
        return {
          food: {
            ...f,
            name: 'Fava Bean Breakfast (Served with 2 Dabo) - ፉል በዳቦ',
            calories_kcal: 480,
            protein_g: 20,
            carbs_g: 68,
            fat_g: 10,
            price_per_portion_etb: 50
          },
          quantity: 1,
          maxQuantity: 1,
          isProteinSource: true,
          serving_size_g: 300,
          customName: 'Fava Bean Breakfast (Served with 2 Dabo) - ፉል በዳቦ',
          portionName: '1 bowl (with 2 Dabo)'
        };
      }

      return {
        food: f,
        quantity: startQty,
        maxQuantity: getMaxPortions(f.name),
        isProteinSource: f.protein_g >= 10 || (f.protein_g / ((f.calories_kcal / 4) || 1)) > 0.25,
        serving_size_g: Math.round(100 * startQty)
      };
    };

    const initialQty = targetCals < 400 ? 0.5 : 1;
    mealItems.push(createItem(poolList[0], initialQty));

    // PAIRING RULE 1: Breakfast Ful + Dabo or Egg + Dabo
    // Enkulal Firfir and Ful already include their 2 Dabo above, so NO extra bread row is added!
    if (lowerMealType === 'breakfast') {
      const firstLower = (poolList[0].name || '').toLowerCase();
      if (firstLower.includes('kinche') || firstLower.includes('genfo') || firstLower.includes('chechebsa')) {
        const tea = foods.find(f => (f.name || '').toLowerCase().includes('tea') || (f.name || '').toLowerCase().includes('shay'));
        if (tea) mealItems.push(createItem(tea, 1.0));
      }
    } else {
      if (poolList.length > 1 && (poolList[0].calories_kcal * initialQty) < (targetCals * 0.75)) {
        mealItems.push(createItem(poolList[1], initialQty));
      }
    }

    // PAIRING RULE 2: MANDATORY INJERA PAIRING FOR ALL ETHIOPIAN STEWS & MEATS
    const hasStew = mealItems.some(i => {
      const n = (i.food.name || '').toLowerCase();
      return n.includes('wot') || n.includes('wat') || n.includes('tibs') || 
             n.includes('shiro') || n.includes('misir') || n.includes('kik') || 
             n.includes('gomen') || n.includes('siga') || n.includes('doro') || n.includes('asa');
    });
    const hasInjera = mealItems.some(i => (i.food.name || '').toLowerCase().includes('injera'));

    if (hasStew && !hasInjera) {
      const injera = foods.find(f => (f.name || '').toLowerCase() === 'injera') || foods.find(f => (f.name || '').toLowerCase().includes('injera'));
      if (injera) {
        const injeraPortion = targetCals >= 800 ? 2.5 : (targetCals >= 500 ? 1.5 : 1.0);
        mealItems.push(createItem(injera, injeraPortion));
      }
    }

    const getCals = () => mealItems.reduce((s, i) => s + (i.food.calories_kcal * i.quantity), 0);
    const getPro = () => mealItems.reduce((s, i) => s + (i.food.protein_g * i.quantity), 0);

    let nextIdx = 2;
    let safety = 0;

    // Decoupled Knapsack scaling
    while (getCals() < targetCals - 50 && safety < 25) {
      safety++;
      const proSatisfied = getPro() >= targetProtein - 3;
      let best = null;
      let bestRoom = 0;

      for (const item of mealItems) {
        if (proSatisfied && item.isProteinSource) continue;
        const room = item.maxQuantity - item.quantity;
        if (room > 0 && room > bestRoom) {
          bestRoom = room;
          best = item;
        }
      }

      if (best) {
        best.quantity += 0.5;
        best.serving_size_g = Math.round(100 * best.quantity);
      } else {
        if (nextIdx < poolList.length) {
          const nextF = poolList[nextIdx];
          nextIdx++;
          if (proSatisfied && nextF.protein_g >= 15) continue;
          mealItems.push(createItem(nextF));
        } else {
          break;
        }
      }
    }

    // Scale down if overshot
    let trimSafety = 0;
    while (getCals() > targetCals + 60 && trimSafety < 20) {
      trimSafety++;
      const reducible = mealItems.filter(i => i.quantity > 0.5);
      if (reducible.length === 0) break;
      const highest = reducible.reduce((p, c) => (c.food.calories_kcal * c.quantity > p.food.calories_kcal * p.quantity) ? c : p);
      highest.quantity -= 0.5;
      highest.serving_size_g = Math.round(100 * highest.quantity);
    }

    // FINAL ETHIOPIAN STAPLE AUDIT & PAIRING ENFORCEMENT
    // No Ethiopian stew, meat, pulse, or egg/ful dish can ever be served standalone!
    const finalHasStew = mealItems.some(i => {
      const n = (i.food.name || '').toLowerCase();
      return n.includes('wot') || n.includes('wat') || n.includes('tibs') || 
             n.includes('shiro') || n.includes('misir') || n.includes('kik') || 
             n.includes('gomen') || n.includes('siga') || n.includes('doro') || 
             n.includes('asa') || n.includes('bakela') || n.includes('dinich wot') ||
             n.includes('tikil gomen') || n.includes('kitfo') || n.includes('dulet');
    });
    const finalHasInjera = mealItems.some(i => (i.food.name || '').toLowerCase().includes('injera'));
    const finalHasBread = mealItems.some(i => {
      const n = (i.food.name || '').toLowerCase();
      return n.includes('dabo') || n.includes('bread') || n.includes('ambasha');
    });

    // 1. If any stew/meat/pulse is present and no Injera is in the meal, add Injera!
    if (finalHasStew && !finalHasInjera) {
      const injera = foods.find(f => (f.name || '').toLowerCase() === 'injera') || foods.find(f => (f.name || '').toLowerCase().includes('injera'));
      if (injera) {
        const injeraQty = targetCals >= 800 ? 2.5 : (targetCals >= 500 ? 2.0 : 1.5);
        mealItems.push(createItem(injera, injeraQty));
      }
    }

    // 2. If standalone egg/ful without bread vehicle is present and neither Bread nor Injera is in the meal, add Bread (Dabo)!
    const finalHasEggOrFulWithoutVehicle = mealItems.some(i => {
      const n = (i.food.name || '').toLowerCase();
      return (n.includes('ful') || n.includes('enkulal') || n.includes('egg')) && !n.includes('dabo') && !n.includes('bread');
    });
    if (finalHasEggOrFulWithoutVehicle && !finalHasBread && !finalHasInjera) {
      const dabo = foods.find(f => (f.name || '').toLowerCase().includes('dabo')) || foods.find(f => (f.name || '').toLowerCase().includes('bread'));
      if (dabo) {
        mealItems.push(createItem(dabo, 1.0));
      }
    }

    // Merge any duplicate food_id entries within this single meal to satisfy database uniqueness
    const mergedMap = new Map();
    for (const item of mealItems) {
      const fid = item.food.food_id;
      if (!mergedMap.has(fid)) {
        mergedMap.set(fid, { ...item });
      } else {
        const existing = mergedMap.get(fid);
        existing.quantity += item.quantity;
        existing.serving_size_g += item.serving_size_g;
      }
    }
    const distinctMealItems = Array.from(mergedMap.values());

    // Decorate final items with exact metrics
    return distinctMealItems.map(item => {
      const isCompletePortion = item.portionName && item.portionName.includes('with 2 Dabo');
      const multiplier = isCompletePortion ? item.quantity : (item.serving_size_g / 100);
      const lower = (item.food.name || '').toLowerCase();
      const isAnimal = ['chicken', 'meat', 'beef', 'egg', 'fish', 'milk', 'yogurt'].some(kw => lower.includes(kw));
      const protein_g = isCompletePortion ? item.food.protein_g : Math.round(item.food.protein_g * multiplier * 10) / 10;
      const portionPrice = item.food.price_per_portion_etb > 0 
        ? item.food.price_per_portion_etb 
        : Math.round((item.food.price_per_kg_etb || 200) * (item.serving_size_g / 1000));

      return {
        ...item,
        calories: isCompletePortion ? item.food.calories_kcal : Math.round(item.food.calories_kcal * multiplier),
        protein_g,
        carbs_g: isCompletePortion ? item.food.carbs_g : Math.round(item.food.carbs_g * multiplier * 10) / 10,
        fat_g: isCompletePortion ? item.food.fat_g : Math.round(item.food.fat_g * multiplier * 10) / 10,
        fiber_g: Math.round((item.food.fiber_g || 0) * multiplier * 10) / 10,
        leucine_g: Math.round(protein_g * (isAnimal ? 0.088 : 0.065) * 10) / 10,
        cost_etb: Math.round(item.quantity * portionPrice)
      };
    });
  }

  static async generateMultiDayPlan(userId, numDays = 14) {
    const client = await pool.connect();
    try {
      const userRes = await client.query('SELECT * FROM user_health_profiles WHERE user_id = $1', [userId]);
      if (userRes.rows.length === 0) throw new Error('User health profile not found');
      
      const profile = userRes.rows[0];
      const targets = this.calculateDailyTargets(profile);
      
      const rawMathPlans = [];
      const mealSplits = {
        'breakfast': { cal: 0.30, p: 0.25 },
        'lunch': { cal: 0.40, p: 0.40 },
        'dinner': { cal: 0.30, p: 0.35 }
      };

      let baseDate = new Date();
      const recentTracker = [];

      for (let dayOffset = 1; dayOffset <= numDays; dayOffset++) {
        let d = new Date(baseDate);
        d.setDate(d.getDate() + dayOffset);
        let targetDate = d.toISOString().split('T')[0];
        
        let dailyMeals = [];
        let dailyUsedFoods = [];

        const isTsom = this.isFastingDay(d);
        const dayProfile = {
          ...profile,
          restrictions: isTsom
            ? Array.from(new Set([...(profile.restrictions || []), 'fasting']))
            : profile.restrictions
        };

        for (const [mealType, split] of Object.entries(mealSplits)) {
          const mCals = targets.calories * split.cal;
          const mPro = targets.protein * split.p;
          const items = await this.selectFoodsForMeal(client, dayProfile, mealType, mCals, mPro, recentTracker, dailyUsedFoods);
          items.forEach(i => {
            i.mealType = mealType;
            dailyUsedFoods.push(i.food.food_id);
            recentTracker.push(i.food.food_id);
          });
          dailyMeals.push(...items);
        }

        if (recentTracker.length > 20) recentTracker.splice(0, recentTracker.length - 20);
        
        rawMathPlans.push({
          date: targetDate,
          meals: dailyMeals,
          ai_chef_notes: null
        });
      }

      // Review with AI critic
      let finalPlans = await aiService.reviewAndRefineMultiDayPlan(rawMathPlans, profile);
      const isOptimized = finalPlans !== rawMathPlans;
      
      if (!Array.isArray(finalPlans) || finalPlans.length !== rawMathPlans.length) {
         finalPlans = rawMathPlans;
      }

      // Save to database
      await client.query('BEGIN');
      
      for (const plan of finalPlans) {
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
