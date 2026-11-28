const crypto = require('crypto');
const pool = require('../db');
const aiService = require('./ai');

const MAX_PORTIONS = {
  'milk': 2, 'juice': 2, 'yogurt': 2, 'smoothie': 1,
  'egg': 4, 'chicken': 2, 'beef': 1.5, 'fish': 2, 'meat': 1.5,
  'bread': 3, 'rice': 2, 'injera': 2.5, 'pasta': 2, 'genfo': 2, 'kinche': 2,
  'shiro': 2, 'lentil': 2, 'bean': 2, 'azifa': 2
};

function getAddisNow(baseDate = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Addis_Ababa',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).formatToParts(baseDate);
  const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
  const hr = map.hour === '24' ? 0 : Number(map.hour);
  return new Date(Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    hr,
    Number(map.minute),
    Number(map.second)
  ));
}

function getAddisDateStr(offsetDays = 0, baseDate = new Date()) {
  const d = getAddisNow(baseDate);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().split('T')[0];
}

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

    // 2. Ethiopian Orthodox Series Fasting (Hudadi / 55-Day Lent / Filseta / Nebiyat):
    // In series fasting seasons, EVERY single day is strictly vegan / plant-based!
    const isSeriesFasting = restrictions.some(r => {
      const s = String(r).toLowerCase();
      return s.includes('series') || s.includes('hudadi') || s.includes('abiy_tsom') ||
        s.includes('55') || s.includes('filseta') || s.includes('nebiyat') || s.includes('lent');
    });
    if (isSeriesFasting) return true;

    // 3. Fasting Season explicitly set to 'none' or 'fasika' (No Fasting):
    const isFasikaOrNone = restrictions.some(r => {
      const s = String(r).toLowerCase();
      return s.includes('no_fasting') || s.includes('fasika') || s === 'none';
    });
    if (isFasikaOrNone) return false;

    // 4. Regular Ethiopian Weekly Fasting (Tsom on Wednesday & Friday):
    const userWantsTsom = restrictions.some(r => {
      const s = String(r).toLowerCase();
      return s.includes('tsom') || (s.includes('fasting') && !s.includes('intermittent') && !s.includes('ramadan'));
    });
    if (userWantsTsom) {
      return this.isFastingDay(date);
    }

    return false;
  }

  static isRamadanFast(restrictions) {
    if (!restrictions || !Array.isArray(restrictions)) return false;
    return restrictions.some(r => {
      const s = String(r).toLowerCase();
      return s.includes('ramadan') || s.includes('muslim_fasting') || s.includes('suhoor');
    });
  }

  static getHealingRemedies(sicknesses = [], isTsom = false) {
    if (!sicknesses || !Array.isArray(sicknesses) || sicknesses.length === 0) return [];
    const list = [];
    const sLower = sicknesses.map(s => String(s).toLowerCase());

    const hasColdOrFlu = sLower.some(s => s.includes('cold') || s.includes('flu') || s.includes('cough'));
    const hasStomach = sLower.some(s => s.includes('stomach') || s.includes('nausea') || s.includes('ache'));
    const hasFever = sLower.some(s => s.includes('fever'));
    const hasFatigue = sLower.some(s => s.includes('fatigue') || s.includes('low energy') || s.includes('weakness'));
    const hasHeadache = sLower.some(s => s.includes('headache'));

    if (hasColdOrFlu) {
      list.push({
        food: {
          food_id: 'remedy-ginger-honey',
          name: 'Hot Ginger & Pure Honey Tea with Lemon (የዝንጅብልና ማር ሻይ ከሎሚ ጋር)',
          calories_kcal: 65,
          protein_g: 0.5,
          carbs_g: 16,
          fat_g: 0,
          food_culture: 'ethiopian',
          category_id: null
        },
        quantity: 1,
        serving_size_g: 300,
        portionName: '1 large cup (300ml)',
        mealType: 'breakfast',
        healNote: 'Antimicrobial & decongestant: Fresh ginger root and raw honey soothe throat and clear sinuses.'
      });
      list.push({
        food: {
          food_id: 'remedy-garlic-shiro',
          name: 'Garlic Shiro Broth (የነጭ ሽንኩርት ሽሮ መረቅ) - Immunity Soup',
          calories_kcal: 140,
          protein_g: 8,
          carbs_g: 18,
          fat_g: 4,
          food_culture: 'ethiopian',
          category_id: null
        },
        quantity: 1,
        serving_size_g: 250,
        portionName: '1 warm bowl (250ml)',
        mealType: 'lunch',
        healNote: 'Potent allicin immune boost: warm spiced chickpea broth clears respiratory passages.'
      });
    }

    if (hasStomach) {
      list.push({
        food: {
          food_id: 'remedy-telba-muk',
          name: 'Warm Flaxseed Drink (የተልባ ሙቅ) - Stomach Soother',
          calories_kcal: 110,
          protein_g: 4,
          carbs_g: 6,
          fat_g: 8,
          food_culture: 'ethiopian',
          category_id: null
        },
        quantity: 1,
        serving_size_g: 250,
        portionName: '1 warm cup (250ml)',
        mealType: 'breakfast',
        healNote: 'Traditional Ethiopian gastro-protective: soluble flaxseed mucilage coats and heals stomach lining.'
      });
      list.push({
        food: {
          food_id: 'remedy-tikur-azmud',
          name: 'Black Cumin Infusion (የጥቁር አዝሙድ ሻይ) - Digestive Comfort',
          calories_kcal: 40,
          protein_g: 1,
          carbs_g: 9,
          fat_g: 0.5,
          food_culture: 'ethiopian',
          category_id: null
        },
        quantity: 1,
        serving_size_g: 250,
        portionName: '1 warm cup (250ml)',
        mealType: 'dinner',
        healNote: 'Traditional carminative & antispasmodic for nausea and stomach pain.'
      });
    }

    if (hasFever) {
      list.push({
        food: {
          food_id: 'remedy-lemon-water',
          name: 'Electrolyte Lemon Water with Honey (የሎሚ ውሀ ከማር ጋር)',
          calories_kcal: 50,
          protein_g: 0.2,
          carbs_g: 13,
          fat_g: 0,
          food_culture: 'ethiopian',
          category_id: null
        },
        quantity: 1,
        serving_size_g: 400,
        portionName: '1 large glass (400ml)',
        mealType: 'snack',
        healNote: 'Essential cellular hydration and mineral replenishment during fever.'
      });
    }

    if (hasFatigue) {
      list.push({
        food: {
          food_id: 'remedy-bula-muk',
          name: isTsom
            ? 'Bula Porridge with Spiced Oil (የቡላ ሙቅ በዘይት) - Vitality Boost'
            : 'Bula Recovery Porridge with Butter & Honey (የቡላ ገንፎ ከቅቤና ማር ጋር)',
          calories_kcal: 310,
          protein_g: 5,
          carbs_g: 68,
          fat_g: isTsom ? 4 : 8,
          food_culture: 'ethiopian',
          category_id: null
        },
        quantity: 1,
        serving_size_g: 250,
        portionName: '1 warm bowl (250g)',
        mealType: 'breakfast',
        healNote: 'Ethiopian enset superfood: easily digested, deep cellular stamina recovery.'
      });
    }

    if (hasHeadache) {
      list.push({
        food: {
          food_id: 'remedy-rosemary-tea',
          name: 'Rosemary Herbal Tea (የስጋ ቅጠል ሻይ ከማር ጋር)',
          calories_kcal: 25,
          protein_g: 0.5,
          carbs_g: 6,
          fat_g: 0,
          food_culture: 'ethiopian',
          category_id: null
        },
        quantity: 1,
        serving_size_g: 300,
        portionName: '1 hot cup (300ml)',
        mealType: 'snack',
        healNote: 'Traditional rosemary infusion improves cranial circulation and relieves tension.'
      });
    }

    return list;
  }

  static getEthiopianPortionName(foodName, quantity, grams = 100, customPortion = null) {
    if (customPortion && customPortion.includes('with 2 Dabo')) return customPortion;
    const n = (foodName || '').toLowerCase().trim();
    const q = Math.round((quantity || 1) * 10) / 10;

    // 1. Teff Injera: strictly in whole / half Injeras, NEVER raw grams!
    if (n.includes('injera') && !n.includes('fitfit') && !n.includes('firfir')) {
      if (q === 1) return '1 Teff Injera';
      if (q === 1.5) return '1.5 Teff Injeras';
      if (q === 2) return '2 Teff Injeras';
      return `${q} Teff Injeras`;
    }

    // 2. Bread (Dabo)
    if (n.includes('dabo') || n.includes('bread') || n.includes('ambasha')) {
      if (q <= 1) return '1 Dabo (Bread)';
      return `${Math.round(q)} Dabo (Bread)`;
    }

    // 3. Stews (Wot / Wat / Shiro / Misir / Kik / Kikil / Dinich / Gomen)
    const isStew = n.includes('wot') || n.includes('wat') || n.includes('shiro') ||
      n.includes('misir') || n.includes('kik') || n.includes('gomen') ||
      n.includes('dinich') || n.includes('kikil');
    if (isStew) {
      if (q <= 1) return '1 big spoon (ladle / ጭልፋ)';
      if (q <= 1.5) return '1.5 big spoons (ladles / ጭልፋ)';
      return '2 big spoons (ladles / ጭልፋ)';
    }

    // 4. Meats (Tibs, Kitfo, Kurt, Dulet)
    if (n.includes('tibs') || n.includes('kitfo') || n.includes('kurt') || n.includes('dulet')) {
      if (q <= 1) return '1 plate (portion)';
      return `${q} plates (portions)`;
    }

    // 5. Eggs (Enkulal)
    if (n.includes('enkulal') || n.includes('egg')) {
      if (n.includes('firfir') || n.includes('fitfit')) {
        const eggCount = q <= 1 ? 2 : 3;
        return `${eggCount} eggs Firfir (Served with 2 Dabo)`;
      }
      const count = Math.round(q * 2) || 2;
      return `${count} Boiled Eggs (እንቁላል)`;
    }

    // 6. Breakfast Porridges & Bowls (Ful, Kinche, Genfo, Chechebsa)
    if (n.includes('ful') || n.includes('bakela')) {
      return '1 bowl (Served with 2 Dabo)';
    }
    if (n.includes('kinche') || n.includes('genfo')) {
      return q <= 1 ? '1 bowl (with butter)' : `${q} bowls (with butter)`;
    }
    if (n.includes('chechebsa')) {
      return '1 plate (with honey & butter)';
    }

    // 7. Beverages (Coffee / Tea / Milk / Ergo)
    if (n.includes('tea') || n.includes('shay') || n.includes('coffee') || n.includes('buna')) {
      return '1 cup (Sini)';
    }
    if (n.includes('milk') || n.includes('ergo') || n.includes('yogurt')) {
      return '1 cup / glass (250ml)';
    }

    // 8. Snacks (Kolo, Fruits)
    if (n.includes('kolo') || n.includes('peanut')) {
      return '1 fistful (Efeign / እፍኝ)';
    }
    if (n.includes('banana') || n.includes('apple') || n.includes('orange')) {
      return `${Math.round(q) || 1} whole fruit`;
    }

    return `${q} portion${q !== 1 ? 's' : ''} (${grams}g)`;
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

      // Economic filter for low budget (250 - 300 ETB / day)
      if (dailyBudget === 'low') {
        const luxuryMeats = ['kurt', 'kitfo', 'tibs', 'beef steak', 'doro wat', 'doro wot', 'sega wat', 'siga wot', 'key wat', 'meat', 'chicken', 'fish', 'asa ', 'steak', 'qanta'];
        if (luxuryMeats.some(kw => lower.includes(kw))) return false;
        if (f.budget_tier === 'luxury' || f.budget_tier === 'moderate') return false;
        if (f.price_per_portion_etb > 120) return false;
      } else if (dailyBudget === 'medium') {
        // Moderate / balanced budget (400 - 800 ETB / day)
        // Allow moderate stews and occasional meats, filter out top luxury
        if (f.price_per_portion_etb > 350) return false;
        if (f.budget_tier === 'luxury') return false;
      }

      // BREAKFAST CULTURAL RULES:
      if (lowerMealType === 'breakfast') {
        // Strictly no lunch/dinner stews or heavy meats at breakfast
        const stewsAndMeats = ['wot', 'wat', 'tibs', 'kurt', 'kitfo', 'dulet', 'kikil', 'siga', 'doro', 'ye-bere', 'ye-beg', 'asa '];
        const isBreakfastException = lower.includes('firfir') || lower.includes('fitfit') || lower.includes('enkulal');
        if (!isBreakfastException && stewsAndMeats.some(kw => lower.includes(kw))) return false;

        // Plain bread/dabo/ambasha is NEVER a standalone breakfast meal by itself
        if ((lower.includes('bread') || lower.includes('dabo') || lower.includes('ambasha')) &&
          !lower.includes('enkulal') && !lower.includes('egg') && !lower.includes('ful')) {
          return false;
        }

        // Must be authentic breakfast food (No raw legumes/pulses like raw mash/gibto at breakfast)
        const isBfItem = [
          'kinche', 'genfo', 'chechebsa', 'ful', 'firfir', 'fitfit', 'oat', 'aja',
          'egg', 'enkulal', 'milk', 'wetet', 'ergo', 'yogurt', 'tea', 'shay',
          'banana', 'apple', 'orange', 'avocado', 'peanut', 'telba'
        ].some(kw => lower.includes(kw));
        if (!isBfItem) return false;
      }

      // SNACK CULTURAL RULES (መክሰስ):
      if (lowerMealType.includes('snack')) {
        // Light, nutritious authentic Ethiopian snacks only
        const isSnackItem = [
          'kolo', 'nifro', 'chickpea', 'shimbra', 'peanut', 'ocholoni', 'ergo', 'yogurt',
          'beso', 'telba', 'banana', 'muz', 'orange', 'birtukan', 'apple', 'pom', 'fruit',
          'tea', 'shay', 'qiqil', 'biskut'
        ].some(kw => lower.includes(kw));
        if (!isSnackItem) return false;
        // Strictly no lunch/dinner stews or injera platters at snack time
        const heavyMeals = ['wot', 'wat', 'tibs', 'kurt', 'kitfo', 'dulet', 'kikil', 'injera'];
        if (heavyMeals.some(kw => lower.includes(kw))) return false;
      }

      // LUNCH & DINNER RULES:
      if (lowerMealType === 'lunch' || lowerMealType === 'dinner') {
        // No morning porridges at lunch/dinner
        const morningOnly = ['kinche', 'genfo', 'oatmeal', 'otmil', 'chechebsa'];
        if (morningOnly.some(kw => lower.includes(kw))) return false;
        // No sweet fruits or dry snacks in savory stews
        const nonDinner = ['banana', 'apple', 'orange', 'papaya', 'mango', 'kolo', 'nifro'];
        if (nonDinner.some(kw => lower.includes(kw))) return false;
        // Plain bread is not a lunch or dinner main dish
        if ((lower.includes('bread') || lower.includes('dabo') || lower.includes('ambasha')) && !lower.includes('firfir') && !lower.includes('fitfit')) {
          return false;
        }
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
        if (cheapStaples.some(kw => lower.includes(kw))) score += 35;
        if (f.budget_tier === 'budget_friendly') score += 15;
      } else if (dailyBudget === 'medium') {
        const balancedStaples = ['shiro', 'misir', 'egg', 'fish', 'chicken', 'injera', 'dabo', 'kinche', 'siga'];
        if (balancedStaples.some(kw => lower.includes(kw))) score += 15;
        if (f.budget_tier === 'moderate') score += 10;
      } else if (dailyBudget === 'high') {
        if (f.budget_tier === 'luxury') score += 20;
      }

      // Circadian & Cultural Meal-Role Timing Boost
      if (lowerMealType === 'breakfast') {
        if (isFasting) {
          if (['ful', 'kinche', 'chechebsa', 'firfir', 'genfo'].some(kw => lower.includes(kw))) score += 40;
        } else {
          if (['enkulal', 'egg', 'kinche', 'chechebsa', 'ful'].some(kw => lower.includes(kw))) score += 40;
        }
        // Plain bread/dabo or plain injera is a vehicle or side, never a primary standalone breakfast dish
        if ((lower.includes('bread') || lower.includes('dabo')) && !lower.includes('enkulal') && !lower.includes('ful')) {
          score -= 50;
        }
      } else if (lowerMealType.includes('snack')) {
        if (['kolo', 'nifro', 'ergo', 'yogurt', 'ocholoni', 'peanut', 'banana', 'orange'].some(kw => lower.includes(kw))) score += 45;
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
    const isBreakfast = lowerMealType === 'breakfast';
    const isSnack = lowerMealType.includes('snack');

    // AUTHENTIC ETHIOPIAN BREAKFAST MAINS:
    // In Ethiopian cuisine, Kinche, Ful, Chechebsa, Enkulal Firfir, Genfo, and Oats are complete breakfast mains.
    // Plain dry Dabo (Bread) or Plain Injera alone is NEVER a standalone breakfast dish.
    let breakfastMains = [];
    if (isBreakfast) {
      breakfastMains = scored.filter(f => {
        const lower = (f.name || '').toLowerCase();
        // Standalone bread / dabo is not a standalone breakfast dish
        if ((lower.includes('bread') || lower.includes('dabo') || lower.includes('ambasha')) &&
          !lower.includes('enkulal') && !lower.includes('egg') && !lower.includes('ful')) {
          return false;
        }
        return ['kinche', 'ful', 'chechebsa', 'firfir', 'fitfit', 'enkulal', 'egg', 'genfo', 'oat', 'aja'].some(kw => lower.includes(kw));
      });

      // Guarantees breakfastMains is NEVER empty even after diversity penalization
      if (breakfastMains.length === 0) {
        breakfastMains = foods.filter(f => {
          const lower = (f.name || '').toLowerCase();
          if (isFasting && (lower.includes('egg') || lower.includes('enkulal') || lower.includes('milk') || lower.includes('yogurt'))) return false;
          if (dailyBudget === 'low' && (f.budget_tier === 'luxury' || f.budget_tier === 'moderate')) return false;
          return ['kinche', 'ful', 'firfir', 'fitfit', 'genfo', 'oat', 'aja'].some(kw => lower.includes(kw));
        });
      }
    }

    let snackPool = [];
    if (isSnack) {
      snackPool = scored.filter(f => {
        const lower = (f.name || '').toLowerCase();
        return ['kolo', 'nifro', 'ergo', 'yogurt', 'ocholoni', 'peanut', 'banana', 'orange', 'apple', 'beso', 'telba'].some(kw => lower.includes(kw));
      });
      if (snackPool.length === 0) {
        snackPool = foods.filter(f => {
          const lower = (f.name || '').toLowerCase();
          if (isFasting && (lower.includes('ergo') || lower.includes('yogurt') || lower.includes('egg'))) return false;
          return ['kolo', 'nifro', 'banana', 'orange', 'beso', 'telba'].some(kw => lower.includes(kw));
        });
      }
    }

    let proteinFoods = scored.filter(f => {
      const lower = (f.name || '').toLowerCase();
      if (lowerMealType === 'breakfast' && (lower.includes('bread') || lower.includes('dabo') || lower.includes('injera')) && !lower.includes('enkulal') && !lower.includes('egg')) {
        return false;
      }
      return (f.protein_g / ((f.calories_kcal / 4) || 1)) > 0.20 || f.protein_g >= 10;
    });
    let carbFoods = scored.filter(f => f.carbs_g >= 15 || f.name.toLowerCase().includes('injera') || f.name.toLowerCase().includes('rice'));

    const poolList = [];
    const used = new Set();
    const add = (item) => {
      if (item && !used.has(item.food_id)) {
        used.add(item.food_id);
        poolList.push(item);
      }
    };

    if (isBreakfast && breakfastMains.length > 0) {
      // Exactly ONE authentic breakfast main dish (never stack two heavy entrees like Ful AND Egg Firfir)
      add(breakfastMains[0]);
      // Optional light accompaniment (tea or banana only)
      const teaOrFruit = scored.find(s => {
        const lower = (s.name || '').toLowerCase();
        return lower.includes('tea') || lower.includes('shay') || lower.includes('banana') || lower.includes('orange');
      });
      if (teaOrFruit) add(teaOrFruit);
    } else if (isSnack && snackPool.length > 0) {
      add(snackPool[0]);
      if (snackPool[1]) add(snackPool[1]);
      for (const s of snackPool) {
        if (poolList.length >= 4) break;
        add(s);
      }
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
            price_per_portion_etb: 120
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
            price_per_portion_etb: 110
          },
          quantity: 1,
          maxQuantity: 1,
          isProteinSource: true,
          serving_size_g: 300,
          customName: 'Fava Bean Breakfast (Served with 2 Dabo) - ፉል በዳቦ',
          portionName: '1 bowl (with 2 Dabo)'
        };
      }
      if (isBreakfast && lower.includes('kinche')) {
        return {
          food: {
            ...f,
            name: 'Cracked Wheat Porridge (Kinche / ቂንጬ)',
            calories_kcal: 520,
            protein_g: 18,
            carbs_g: 85,
            fat_g: 10,
            price_per_portion_etb: 75
          },
          quantity: 1,
          maxQuantity: 2,
          isProteinSource: false,
          serving_size_g: 350,
          customName: 'Cracked Wheat Porridge (Kinche / ቂንጬ)',
          portionName: '1 bowl (with butter/oil)'
        };
      }
      if (isBreakfast && lower.includes('chechebsa')) {
        return {
          food: {
            ...f,
            name: 'Shredded Flatbread (Chechebsa / ጬጬብሳ)',
            calories_kcal: 550,
            protein_g: 15,
            carbs_g: 75,
            fat_g: 20,
            price_per_portion_etb: 140
          },
          quantity: 1,
          maxQuantity: 2,
          isProteinSource: false,
          serving_size_g: 300,
          customName: 'Shredded Flatbread (Chechebsa / ጬጬብሳ)',
          portionName: '1 plate (with honey & butter)'
        };
      }

      const itemMax = dailyBudget === 'low'
        ? ((f.name || '').toLowerCase().includes('injera') ? 1.5 : 1.0)
        : getMaxPortions(f.name);
      return {
        food: f,
        quantity: startQty,
        maxQuantity: itemMax,
        isProteinSource: f.protein_g >= 10 || (f.protein_g / ((f.calories_kcal / 4) || 1)) > 0.25,
        serving_size_g: Math.round(100 * startQty)
      };
    };

    if (isSnack) {
      // Authentic Ethiopian Snack: Exactly 1 light, appropriate serving (Kolo, Nifro, Ergo, Fruit)
      const snackItem = poolList[0];
      mealItems.push({
        food: snackItem,
        quantity: 1,
        maxQuantity: 1.5,
        isProteinSource: snackItem.protein_g >= 8,
        serving_size_g: Math.round(100)
      });
      return mealItems;
    }

    const initialQty = 1;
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
      if (dailyBudget !== 'low' && poolList.length > 1 && (poolList[0].calories_kcal * initialQty) < (targetCals * 0.75)) {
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
        const injeraPortion = dailyBudget === 'low'
          ? 1.0
          : (targetCals >= 800 ? 2.5 : (targetCals >= 500 ? 1.5 : 1.0));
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
        if (lowerMealType === 'breakfast') break; // Never add a second main dish to breakfast
        if (dailyBudget === 'low') break; // In low budget, strictly 1 main entree per meal to stay within 250 - 300 ETB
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

  static async generateMultiDayPlan(userId, numDays = 14, options = {}) {
    const { skipExistingToday = false } = options || {};
    let rawMathPlans = [];
    let targets = null;
    let profile = null;
    const client = await pool.connect();
    try {
      const userRes = await client.query('SELECT * FROM user_profiles WHERE user_id = $1', [userId]);
      profile = userRes.rows[0] || {
        user_id: userId,
        weight_kg: 72,
        height_cm: 175,
        age: 26,
        gender: 'male',
        fitness_level: 5,
        goal: 'maintenance',
        restrictions: []
      };
      if (!profile.gender && profile.sex) profile.gender = profile.sex;
      if (!profile.weight_kg) profile.weight_kg = 72;
      if (!profile.height_cm) profile.height_cm = 175;
      if (!profile.age) profile.age = 26;
      targets = this.calculateDailyTargets(profile);

      // Check for global Ethiopian fasting season from system_settings
      let globalSeason = 'weekly';
      try {
        const sRes = await client.query("SELECT setting_value FROM system_settings WHERE setting_key = 'ethiopian_fasting_season'");
        if (sRes.rows[0]?.setting_value) globalSeason = sRes.rows[0].setting_value;
      } catch (e) { }

      // Effective user restrictions combined with global season
      let effectiveRestrictions = [...(profile.restrictions || [])];
      if (globalSeason === 'hudadi' || globalSeason === 'series_fasting') {
        if (!effectiveRestrictions.includes('none') && !effectiveRestrictions.includes('no_fasting')) {
          effectiveRestrictions.push('series_fasting');
        }
      } else if (globalSeason === 'ramadan') {
        effectiveRestrictions.push('ramadan');
      }

      const isRamadan = this.isRamadanFast(effectiveRestrictions);
      let numMeals = profile.meals_today_override || parseInt(profile.meals_per_day) || 3;
      if (isRamadan) numMeals = 2;

      // Culturally grounded meal splits for Ethiopia
      let mealSplits = {};
      if (isRamadan) {
        mealSplits = {
          'suhoor': { cal: 0.45, p: 0.40, label: 'Suhoor (ቅድመ-ንጋት / ሱሁር)' },
          'iftar': { cal: 0.55, p: 0.60, label: 'Iftar (ድህረ-ፀሐይ / ኢፍጣር)' }
        };
      } else if (numMeals === 1) {
        mealSplits = {
          'dinner': { cal: 1.0, p: 1.0, label: 'Daily Feast (OMAD)' }
        };
      } else if (numMeals === 2) {
        mealSplits = {
          'lunch': { cal: 0.50, p: 0.50, label: 'Lunch (ምሳ)' },
          'dinner': { cal: 0.50, p: 0.50, label: 'Dinner (እራት)' }
        };
      } else if (numMeals === 4) {
        mealSplits = {
          'breakfast': { cal: 0.25, p: 0.25, label: 'Breakfast (ቁርስ)' },
          'lunch': { cal: 0.35, p: 0.35, label: 'Lunch (ምሳ)' },
          'snack': { cal: 0.15, p: 0.15, label: 'Afternoon Snack (መክሰስ)' },
          'dinner': { cal: 0.25, p: 0.25, label: 'Dinner (እራት)' }
        };
      } else if (numMeals === 5) {
        mealSplits = {
          'breakfast': { cal: 0.25, p: 0.20, label: 'Breakfast (ቁርስ)' },
          'snack_1': { cal: 0.10, p: 0.10, label: 'Morning Snack (የረፋድ መክሰስ)' },
          'lunch': { cal: 0.30, p: 0.35, label: 'Lunch (ምሳ)' },
          'snack_2': { cal: 0.10, p: 0.10, label: 'Evening Snack (የከሰዓት መክሰስ)' },
          'dinner': { cal: 0.25, p: 0.25, label: 'Dinner (እራት)' }
        };
      } else if (numMeals === 6) {
        mealSplits = {
          'breakfast': { cal: 0.20, p: 0.20, label: 'Breakfast (ቁርስ)' },
          'snack_1': { cal: 0.10, p: 0.10, label: 'Morning Snack' },
          'lunch': { cal: 0.25, p: 0.25, label: 'Lunch (ምሳ)' },
          'snack_2': { cal: 0.10, p: 0.10, label: 'Afternoon Snack' },
          'dinner': { cal: 0.25, p: 0.25, label: 'Dinner (እራት)' },
          'snack_3': { cal: 0.10, p: 0.10, label: 'Late Snack' }
        };
      } else {
        // Standard 3 meals
        mealSplits = {
          'breakfast': { cal: 0.30, p: 0.25, label: 'Breakfast (ቁርስ)' },
          'lunch': { cal: 0.40, p: 0.40, label: 'Lunch (ምሳ)' },
          'dinner': { cal: 0.30, p: 0.35, label: 'Dinner (እራት)' }
        };
      }

      // Sickness appetite adjustments
      const currentSickness = Array.isArray(profile.current_sickness) ? profile.current_sickness : [];
      const hasAppetiteLoss = currentSickness.some(s => String(s).toLowerCase().includes('appetite'));
      const appetiteFactor = hasAppetiteLoss ? 0.80 : 1.0; // 20% gentle calorie reduction during appetite loss

      let baseDate = new Date();
      const recentTracker = [];
      rawMathPlans = [];

      for (let dayOffset = 0; dayOffset <= numDays; dayOffset++) {
        let targetDate = getAddisDateStr(dayOffset, baseDate);

        let dailyMeals = [];
        let dailyUsedFoods = [];

        const isTsom = this.isFastingApplicable(effectiveRestrictions, targetDate);
        const dayProfile = {
          ...profile,
          restrictions: isTsom
            ? Array.from(new Set([...effectiveRestrictions, 'fasting']))
            : effectiveRestrictions
        };

        for (const [mealType, split] of Object.entries(mealSplits)) {
          const mCals = targets.calories * split.cal * appetiteFactor;
          const mPro = targets.protein * split.p * appetiteFactor;
          const items = await this.selectFoodsForMeal(client, dayProfile, mealType, mCals, mPro, recentTracker, dailyUsedFoods);
          items.forEach(i => {
            i.mealType = mealType;
            dailyUsedFoods.push(i.food.food_id);
            recentTracker.push(i.food.food_id);
          });
          dailyMeals.push(...items);
        }

        // Attach Ethiopian Traditional Healing Remedies if user is currently sick
        if (currentSickness.length > 0) {
          const remedies = NutritionEngine.getHealingRemedies(currentSickness, isTsom);
          remedies.forEach(rem => {
            dailyMeals.push(rem);
          });
        }

        if (recentTracker.length > 20) recentTracker.splice(0, recentTracker.length - 20);

        rawMathPlans.push({
          date: targetDate,
          meals: dailyMeals,
          ai_chef_notes: null
        });
      }
    } finally {
      client.release();
    }

    // Review with AI critic (fast 2.5s timeout protects from network stalls)
    let finalPlans = rawMathPlans;
    try {
      const reviewed = await aiService.reviewAndRefineMultiDayPlan(rawMathPlans, profile);
      if (Array.isArray(reviewed) && reviewed.length === rawMathPlans.length) {
        finalPlans = reviewed;
      }
    } catch (aiErr) {
      console.warn('AI critic review note:', aiErr.message);
    }
    const isOptimized = finalPlans !== rawMathPlans;

    // Save to database with a fresh, dedicated connection
    const saveClient = await pool.connect();
    try {
      await saveClient.query('BEGIN');
      const todayAddis = getAddisDateStr(0);

      for (const plan of finalPlans) {
        // Clean existing meal plan for this user and date (unless background refresh keeps today's active checkmarks)
        const existing = await saveClient.query(
          `SELECT id FROM "MealPlan" WHERE "userId"::text = $1::text AND date = $2::date`,
          [userId, plan.date]
        );
        if (skipExistingToday && plan.date === todayAddis && existing.rows.length > 0) {
          continue;
        }
        if (existing.rows.length > 0) {
          const pIds = existing.rows.map(r => r.id);
          await saveClient.query(`DELETE FROM "MealPlanItem" WHERE "mealPlanId" = ANY($1)`, [pIds]);
          await saveClient.query(`DELETE FROM "MealPlan" WHERE id = ANY($1)`, [pIds]);
        }

        const planId = crypto.randomUUID();

        // Calculate actual totals for the day
        let totalCals = 0, totalP = 0, totalC = 0, totalF = 0;
        for (const item of plan.meals) {
          const m = (item.serving_size_g || 100) / 100;
          totalCals += (item.food.calories_kcal || 0) * m;
          totalP += (item.food.protein_g || 0) * m;
          totalC += (item.food.carbs_g || 0) * m;
          totalF += (item.food.fat_g || 0) * m;
        }

        await saveClient.query(`
          INSERT INTO "MealPlan" (id, "userId", date, "totalCalories", "totalProtein", "totalCarbs", "totalFat", "createdAt", "updatedAt")
          VALUES ($1, $2, $3::date, $4, $5, $6, $7, NOW(), NOW())
        `, [
          planId, userId, plan.date,
          Math.round(totalCals),
          Math.round(totalP * 10) / 10,
          Math.round(totalC * 10) / 10,
          Math.round(totalF * 10) / 10
        ]);

        for (const item of plan.meals) {
          const m = (item.serving_size_g || 100) / 100;
          const itemId = crypto.randomUUID();
          const mealType = (item.mealType || 'other').toLowerCase();
          const foodName = item.food.name || 'Food';
          const portionName = NutritionEngine.getEthiopianPortionName(foodName, item.quantity, item.serving_size_g, item.portionName);
          const calories = Math.round((item.food.calories_kcal || 0) * m);
          const protein = Math.round((item.food.protein_g || 0) * m * 10) / 10;
          const carbs = Math.round((item.food.carbs_g || 0) * m * 10) / 10;
          const fat = Math.round((item.food.fat_g || 0) * m * 10) / 10;
          const imageUrl = item.food.image_url || null;

          const isUUID = (str) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(str));
          let validFoodId = item.food?.food_id;
          if (!isUUID(validFoodId)) {
            const h = crypto.createHash('md5').update(String(validFoodId || foodName)).digest('hex');
            validFoodId = `${h.substring(0, 8)}-${h.substring(8, 12)}-4${h.substring(13, 16)}-a${h.substring(17, 20)}-${h.substring(20, 32)}`;
          }

          await saveClient.query(`
            INSERT INTO "MealPlanItem" (id, "mealPlanId", "mealType", "foodId", "foodName", "portionName", quantity, calories, protein, carbs, fat, "imageUrl")
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          `, [
            itemId, planId, mealType, validFoodId, foodName,
            portionName, item.quantity || 1, calories,
            protein, carbs, fat, imageUrl
          ]);
        }
      }

      await saveClient.query('COMMIT');
      return { success: true, daysGenerated: numDays, targets, optimized: isOptimized };
    } catch (saveErr) {
      await saveClient.query('ROLLBACK');
      console.error('Error saving generated meal plan:', saveErr);
      throw saveErr;
    } finally {
      saveClient.release();
    }
  }
}

module.exports = NutritionEngine;
