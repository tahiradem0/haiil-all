export const calculateMetrics = (userData) => {
  const { 
    age, sex, height_cm, weight_kg, waist_cm, neck_cm, hip_cm, 
    goal, meals_per_day_default, food_culture,
    allergies, religious_restrictions, health_conditions, disliked_foods
  } = userData;

  const weight = parseFloat(weight_kg) || 70;
  const height = parseFloat(height_cm) || 170;
  const ageNum = parseInt(age, 10) || 30;
  
  // BMI
  const height_m = height / 100;
  const bmi = weight / (height_m * height_m);

  // Body Fat (Navy Method approx, safely guarded against non-positive log inputs)
  let estimated_body_fat_percentage = 15; // default
  const wNum = Number(waist_cm);
  const nNum = Number(neck_cm);
  const hNum = Number(hip_cm);
  if (wNum > 0 && nNum > 0 && height > 0) {
    let rawBf = NaN;
    if (sex === 'male' && wNum - nNum > 1) {
      rawBf = 495 / (1.0324 - 0.19077 * Math.log10(wNum - nNum) + 0.15456 * Math.log10(height)) - 450;
    } else if (sex === 'female' && hNum > 0 && wNum + hNum - nNum > 1) {
      rawBf = 495 / (1.29579 - 0.35004 * Math.log10(wNum + hNum - nNum) + 0.22100 * Math.log10(height)) - 450;
    }
    if (Number.isFinite(rawBf)) {
      estimated_body_fat_percentage = Math.min(60, Math.max(4, rawBf));
    }
  }

  // BMR (Mifflin-St Jeor)
  let bmr = 10 * weight + 6.25 * height - 5 * ageNum;
  bmr += sex === 'male' ? 5 : -161;

  // Inferred Activity Level
  const inferred_activity_level = 'moderate'; 
  const activityMultiplier = 1.55; // moderate

  // TDEE
  const tdee = bmr * activityMultiplier;

  // Calorie Target
  let calorie_target = tdee;
  if (goal === 'fat_loss') calorie_target -= 500;
  else if (goal === 'muscle_gain') calorie_target += 300;

  // Macro Targets
  const protein = weight * 2.2; // 2.2g per kg
  const fat = (calorie_target * 0.25) / 9; // 25% from fat
  const carbs = (calorie_target - (protein * 4) - (fat * 9)) / 4;
  const macro_targets = { protein: Math.round(protein), carbs: Math.round(carbs), fat: Math.round(fat) };

  // Hydration Target (ml)
  const hydration_target = weight * 35; 

  // Mock adherence & digestion scores
  const adherence_score = 100;
  const digestion_pattern_score = 100;

  return {
    bmi: bmi.toFixed(1),
    estimated_body_fat_percentage: estimated_body_fat_percentage.toFixed(1),
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    calorie_target: Math.round(calorie_target),
    macro_targets,
    hydration_target: Math.round(hydration_target),
    inferred_activity_level,
    adherence_score,
    digestion_pattern_score
  };
};
