// Thin admin -> backend bridge.
//
// The backend owns the single authoritative nutrition engine (database-fed
// recipe nutrition + main-first meal composer). Admin routes call these
// endpoints instead of running a second, divergent planner. When the backend
// cannot be reached (e.g. split deployment without private networking), routes
// may opt into an explicitly flagged local fallback.

const NutritionEngine = require('./nutritionEngine');

const BACKEND_URL = (
  process.env.HAIIL_BACKEND_URL ||
  process.env.BACKEND_URL ||
  `http://localhost:${process.env.BACKEND_PORT || 4000}`
).replace(/\/+$/, '');

function buildHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  if (process.env.NUTRITION_ADMIN_API_KEY) {
    headers['x-admin-key'] = process.env.NUTRITION_ADMIN_API_KEY;
  }
  return headers;
}

async function callBackend(path, { method = 'POST', body, timeoutMs = 180000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${BACKEND_URL}${path}`, {
      method,
      headers: buildHeaders(),
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const error = new Error(
        payload?.message || payload?.error || `Backend nutrition engine returned ${response.status}`,
      );
      error.httpStatus = response.status;
      error.backendRejected = response.status >= 400 && response.status < 500;
      throw error;
    }
    return payload;
  } catch (err) {
    if (err && (err.backendRejected || err.httpStatus)) throw err;
    const error = new Error(
      `Authoritative backend nutrition engine is unreachable (${BACKEND_URL}): ${err?.message || err}`,
    );
    error.unreachable = true;
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function round(value, digits = 2) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return null;
  const factor = 10 ** digits;
  return Math.round(Number(value) * factor) / factor;
}

function normalizeProfile(body) {
  const budgetEtb =
    body.budget_etb !== undefined && body.budget_etb !== null && Number(body.budget_etb) > 0
      ? Number(body.budget_etb)
      : null;
  return {
    weight_kg: Number(body.weight_kg) || 60,
    height_cm: Number(body.height_cm) || 178,
    age: Number(body.age) || 21,
    gender: body.gender || 'male',
    goal: body.goal || 'muscle_gain',
    fitness_level: Number(body.fitness_level) || 4,
    meals_per_day: Number(body.meals_per_day) || 3,
    daily_budget:
      body.daily_budget ||
      (budgetEtb === null ? null : budgetEtb <= 450 ? 'low' : budgetEtb <= 800 ? 'medium' : 'high'),
    budget_etb: budgetEtb,
    daily_budget_etb:
      body.daily_budget_etb !== undefined && Number(body.daily_budget_etb) > 0
        ? Number(body.daily_budget_etb)
        : budgetEtb,
    meal_budget_etb:
      body.meal_budget_etb !== undefined && Number(body.meal_budget_etb) > 0
        ? Number(body.meal_budget_etb)
        : null,
    restrictions: Array.isArray(body.restrictions)
      ? body.restrictions
      : body.restriction && body.restriction !== 'none'
        ? [body.restriction]
        : [],
    disliked_foods: Array.isArray(body.disliked_foods) ? body.disliked_foods : [],
    allergies: Array.isArray(body.allergies) ? body.allergies : [],
    prep_limitations: Array.isArray(body.prep_limitations) ? body.prep_limitations : [],
    date: body.date || body.target_date || null,
  };
}

function mealSplitPlan(mealsPerDay) {
  if (mealsPerDay === 4) {
    return [
      { period: 'breakfast', label: 'Breakfast', cal: 0.25, protein: 0.25 },
      { period: 'lunch', label: 'Lunch', cal: 0.35, protein: 0.35 },
      { period: 'snack', label: 'Snack', cal: 0.15, protein: 0.15 },
      { period: 'dinner', label: 'Dinner', cal: 0.25, protein: 0.25 },
    ];
  }
  return [
    { period: 'breakfast', label: 'Breakfast', cal: 0.3, protein: 0.25 },
    { period: 'lunch', label: 'Lunch', cal: 0.4, protein: 0.4 },
    { period: 'dinner', label: 'Dinner', cal: 0.3, protein: 0.35 },
  ];
}

function mapSuggestionToAdminMeal(profile, split, target, result, mealBudgetEtb) {
  const suggestion = result.suggestions?.[0];
  if (!suggestion) {
    const error = new Error(
      `No database-verified ${split.period} menu items could compose a meal for this profile.`,
    );
    error.httpStatus = 422;
    error.backendRejected = true;
    throw error;
  }
  const costKnown = suggestion.cost?.known === true;
  const items = (suggestion.items || []).map((item) => ({
    food_id: item.foodId,
    name: item.name,
    name_am: item.nameAm,
    image_url: item.imageUrl,
    role: item.role,
    menu_role: item.menuRole,
    drinkable: item.drinkable,
    portion_name: item.portionName,
    quantity: item.servings,
    serving_size_g: item.portionGrams,
    calories: round(item.calories, 1),
    protein_g: round(item.protein, 1),
    carbs_g: round(item.carbs, 1),
    fat_g: round(item.fat, 1),
    fiber_g: round(item.fiber, 1),
    // Leucine is not in the verified nutrient schema yet: report null, never 0.
    leucine_g: null,
    cost_etb: item.cost?.known ? round(item.cost.maxEtb, 2) : null,
    cost_min_etb: item.cost?.known ? round(item.cost.minEtb, 2) : null,
    cost_max_etb: item.cost?.known ? round(item.cost.maxEtb, 2) : null,
    cost_known: Boolean(item.cost?.known),
    allergens: item.allergens || [],
  }));
  const mealCalories = suggestion.nutrition?.calories;
  const mealProtein = suggestion.nutrition?.protein;
  const weightG = suggestion.totalGrams;
  return {
    meal_name: split.label,
    mealPeriod: split.period,
    target_calories: Math.round(target.calories),
    target_protein: round(target.protein, 1),
    selected_suggestion: suggestion,
    suggestions: result.suggestions,
    items,
    summary: {
      calories: mealCalories === null ? null : Math.round(mealCalories),
      protein_g: round(mealProtein, 1),
      carbs_g: round(suggestion.nutrition?.carbs, 1),
      fat_g: round(suggestion.nutrition?.fat, 1),
      fiber_g: round(suggestion.nutrition?.fiber, 1),
      leucine_g: null,
      cost_etb: costKnown ? round(suggestion.cost.maxEtb, 2) : null,
      cost_min_etb: costKnown ? round(suggestion.cost.minEtb, 2) : null,
      cost_max_etb: costKnown ? round(suggestion.cost.maxEtb, 2) : null,
      cost_known: costKnown,
      budget_etb: mealBudgetEtb,
      budget_status: suggestion.budget?.status || 'not_evaluated',
      budget_note: suggestion.budget?.note || null,
      nutrition_status: suggestion.nutritionalSuitability?.status || 'insufficient_data',
      nutrition_suitability: suggestion.nutritionalSuitability,
      data_quality: suggestion.dataQuality,
      weight_g: round(weightG, 1),
      reason: suggestion.reason,
    },
  };
}

/**
 * Run a full-day simulation through the backend engine. Returns the same
 * top-level shape the admin Simulator UI expects, plus engine metadata.
 */
async function simulatePlan(body) {
  const profile = normalizeProfile(body);
  const targets = NutritionEngine.calculateDailyTargets(profile);
  const bmr = NutritionEngine.calculateBMR(
    profile.weight_kg,
    profile.height_cm,
    profile.age,
    profile.gender,
  );
  const activityMultiplier = NutritionEngine.getActivityMultiplier(profile.fitness_level);
  const tdee = Math.round(bmr * activityMultiplier);
  const splits = mealSplitPlan(profile.meals_per_day);

  const results = await Promise.all(
    splits.map(async (split) => {
      const target = {
        calories: Math.round(targets.calories * split.cal),
        protein: Math.max(1, round(targets.protein * split.protein, 1)),
        carbs: round(targets.carbs * split.cal, 1),
        fat: round(targets.fat * split.cal, 1),
      };
      const budgetShare = profile.meal_budget_etb ?? (
        profile.daily_budget_etb ? profile.daily_budget_etb * split.cal : null
      );
      const result = await callBackend('/nutrition/engine/simulate', {
        method: 'POST',
        body: {
          mealPeriod: split.period,
          target,
          date: profile.date,
          mealBudgetEtb: budgetShare,
          tier: profile.daily_budget,
          profile: {
            allergies: profile.allergies,
            restrictions: profile.restrictions,
            disliked_foods: profile.disliked_foods,
            prep_limitations: profile.prep_limitations,
            dailyBudgetTier: profile.daily_budget,
          },
          maxSuggestions: 3,
          maxAddons: 2,
          optimizePortions: true,
        },
      });
      return { split, target, result, budgetShare };
    }),
  );

  const meals = results.map(({ split, target, result, budgetShare }) =>
    mapSuggestionToAdminMeal(profile, split, target, result, budgetShare),
  );

  const totals = meals.reduce(
    (acc, meal) => {
      acc.calories += Number(meal.summary.calories) || 0;
      acc.protein_g += Number(meal.summary.protein_g) || 0;
      acc.carbs_g += Number(meal.summary.carbs_g) || 0;
      acc.fat_g += Number(meal.summary.fat_g) || 0;
      acc.fiber_g += Number(meal.summary.fiber_g) || 0;
      acc.total_weight_g += Number(meal.summary.weight_g) || 0;
      if (meal.summary.cost_known) {
        acc.cost_min += Number(meal.summary.cost_min_etb) || 0;
        acc.cost_max += Number(meal.summary.cost_max_etb) || 0;
        if (acc.all_costs_known) acc.cost_etb += Number(meal.summary.cost_etb) || 0;
      } else {
        acc.all_costs_known = false;
        acc.cost_etb = null;
      }
      return acc;
    },
    {
      calories: 0,
      protein_g: 0,
      carbs_g: 0,
      fat_g: 0,
      fiber_g: 0,
      total_weight_g: 0,
      cost_etb: 0,
      cost_min: 0,
      cost_max: 0,
      all_costs_known: true,
    },
  );

  const dailyBudget = profile.daily_budget_etb;
  let budgetStatus = 'not_evaluated';
  let costMin = null;
  let costMax = null;
  let costEtb = null;
  if (totals.all_costs_known) {
    costMin = round(totals.cost_min, 2);
    costMax = round(totals.cost_max, 2);
    costEtb = round(totals.cost_etb, 2);
    if (dailyBudget) {
      if (costMax <= dailyBudget + 1e-9) budgetStatus = 'within';
      else if (costMin > dailyBudget + 1e-9) budgetStatus = 'over';
      else budgetStatus = 'at_risk';
    }
  } else if (dailyBudget) {
    budgetStatus = 'cost_unknown';
  }

  return {
    engine: 'backend',
    engine_version: 'nutrition-v4-main-first',
    profile: {
      ...profile,
      daily_budget: profile.daily_budget,
      budget_etb: profile.budget_etb,
    },
    scientific_metrics: {
      bmr,
      activity_multiplier: activityMultiplier,
      tdee,
      target_calories: targets.calories,
      target_protein_g: targets.protein,
      target_carbs_g: targets.carbs,
      target_fat_g: targets.fat,
    },
    daily_totals: {
      calories: Math.round(totals.calories),
      protein_g: round(totals.protein_g, 1),
      carbs_g: round(totals.carbs_g, 1),
      fat_g: round(totals.fat_g, 1),
      fiber_g: round(totals.fiber_g, 1),
      leucine_g: null,
      total_weight_g: round(totals.total_weight_g, 1),
      cost_etb: costEtb,
      cost_min_etb: costMin,
      cost_max_etb: costMax,
      cost_known: totals.all_costs_known,
      budget_etb: dailyBudget,
      budget_status: budgetStatus,
      budget_difference_etb:
        dailyBudget && costMax !== null ? round(dailyBudget - costMax, 2) : null,
      budget_difference_min_etb:
        dailyBudget && costMin !== null ? round(dailyBudget - costMin, 2) : null,
    },
    meals,
  };
}

async function generatePlan(userId, date) {
  return callBackend('/nutrition/engine/generate-plan', {
    method: 'POST',
    body: { userId, date: date || null, seed: `admin:${Date.now()}` },
  });
}

async function swapOptions(query) {
  const params = new URLSearchParams();
  for (const key of ['mealPeriod', 'foodId', 'foodName', 'contact', 'userId', 'date']) {
    if (query && query[key] !== undefined && query[key] !== null && query[key] !== '') {
      params.set(key, String(query[key]));
    }
  }
  return callBackend(`/nutrition/engine/swap-options?${params.toString()}`, {
    method: 'GET',
  });
}

async function swap(body) {
  return callBackend('/nutrition/engine/swap', { method: 'PUT', body });
}

module.exports = {
  BACKEND_URL,
  simulatePlan,
  generatePlan,
  swapOptions,
  swap,
};
