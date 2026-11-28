/**
 * Haiil Pro Deep-Personalization Workout Engine
 * ---------------------------------------------
 * Generates scientifically calibrated, injury-safe, culturally adapted workouts
 * from the PostgreSQL exercise catalog (`exercises` + `exercise_categories` +
 * `exercise_alternatives` + `workout_logs`) tailored to:
 *   - Sex (male / female load ratios, muscle emphasis, MuscleMap model)
 *   - Age bracket (teen 13-19, young/adult 20-49, senior 50+)
 *   - Body composition / frame (BMI & body fat: underweight/hardgainer, healthy, overweight)
 *   - Athlete archetypes (balanced, bodybuilding, athlete, aerobic, trainer, yoga, boxer, senior_wellness)
 *   - Equipment environment (gym, home, dumbbells_only) & custom weekly splits
 *   - Injuries & medical conditions (knee pain, back pain, shoulder pain, hypertension, PCOS, diabetes)
 *   - Progressive overload from completed `workout_logs`
 *   - Active sickness & Ethiopian fasting / Ramadan protocols (strict safety override layer)
 */

// ── Static fallback recovery cards (used only for mandatory Fever Rest) ───
const FEVER_RECOVERY_EXERCISES = [
  {
    id: 'rec_fever_1',
    name: 'Diaphragmatic Breathing (4-7-8)',
    sets: 3,
    reps: '5 min',
    weight: 'Rest Only',
    restSeconds: 30,
    muscleGroup: 'Recovery',
    description: 'Inhale gently for 4s, hold 7s, exhale slowly for 8s. Lowers heart rate and cortisol.',
    equipment: 'Mat / Bed',
    emoji: '🫁',
    gifUrl: 'https://v2.exercisedb.io/image/0462',
    alternatives: []
  },
  {
    id: 'rec_fever_2',
    name: 'Gentle Neck & Shoulder Rolls',
    sets: 2,
    reps: '8 slow',
    weight: 'Zero Strain',
    restSeconds: 30,
    muscleGroup: 'Mobility',
    description: 'Slowly roll shoulders backward to release tension without elevating body temperature.',
    equipment: 'Seated',
    emoji: '🧘',
    gifUrl: 'https://v2.exercisedb.io/image/0690',
    alternatives: []
  },
  {
    id: 'rec_fever_3',
    name: 'Warm Hydration & Rest Protocol',
    sets: 1,
    reps: '10 min',
    weight: 'Hydration',
    restSeconds: 0,
    muscleGroup: 'Immunity',
    description: 'Sip warm lemon-honey or ginger water and rest. Training resumes once fever clears.',
    equipment: 'None',
    emoji: '🍵',
    gifUrl: 'https://v2.exercisedb.io/image/1494',
    alternatives: []
  }
];

const HOME_EQUIPMENT = new Set(['bodyweight', 'mat', 'resistance band', 'pull-up bar', 'jump rope', 'none', 'seated']);
const DUMBBELL_ONLY_EQUIPMENT = new Set([...HOME_EQUIPMENT, 'dumbbells', 'bench']);

function parseJsonArray(val) {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

/**
 * 1. Scale string weights by multiplier cleanly to realistic gym plate steps
 */
function roundWeight(val) {
  if (!Number.isFinite(val) || val <= 0) return 0;
  if (val < 12) return Math.max(2, Math.round(val));
  return Math.max(2.5, Math.round(val / 2.5) * 2.5);
}

function scaleWeightLabel(weightStr, factor) {
  if (!weightStr || typeof weightStr !== 'string') return weightStr;
  const match = weightStr.match(/^(\d+(?:\.\d+)?)\s*kg(.*)$/i);
  if (!match) {
    if (weightStr.toLowerCase().includes('bodyweight') && factor < 0.85) return 'Light / Controlled';
    return weightStr;
  }
  const rounded = roundWeight(parseFloat(match[1]) * factor);
  return `${rounded} kg${match[2] || ''}`;
}

/**
 * 2. Extract Health & Ethiopian Fasting flags
 */
function detectHealthContext(profile = {}, dateObj = new Date()) {
  const sicknessList = parseJsonArray(profile.current_sickness || profile.currentSickness);
  const sLower = sicknessList.map(s => String(s).toLowerCase());
  const restrictions = parseJsonArray(profile.restrictions);
  const rLower = restrictions.map(r => String(r).toLowerCase());

  const hasFever = sLower.some(s => s.includes('fever'));
  const hasGiOrNausea = sLower.some(s => s.includes('stomach') || s.includes('nausea') || s.includes('appetite'));
  const hasColdOrHeadache = sLower.some(s => s.includes('cold') || s.includes('flu') || s.includes('headache'));
  const hasFatigueOrSoreness = sLower.some(s => s.includes('fatigue') || s.includes('sore'));

  let sicknessTier = 'none';
  if (hasFever) sicknessTier = 'fever';
  else if (hasColdOrHeadache || hasGiOrNausea) sicknessTier = 'respiratory_gi';
  else if (hasFatigueOrSoreness) sicknessTier = 'fatigue';

  const dayOfWeek = dateObj.getDay();
  const isWedOrFri = dayOfWeek === 3 || dayOfWeek === 5;
  const hasNoFasting = rLower.some(r => r.includes('no_fasting') || r.includes('none'));

  let fastingMode = 'none';
  if (!hasNoFasting) {
    if (rLower.some(r => r.includes('ramadan'))) fastingMode = 'ramadan';
    else if (rLower.some(r => r.includes('series') || r.includes('hudadi') || r.includes('55'))) fastingMode = 'series_tsom';
    else if (rLower.some(r => r.includes('vegan') || r.includes('plant'))) fastingMode = 'vegan';
    else if (rLower.some(r => r.includes('tsom') || r.includes('fasting')) && isWedOrFri) fastingMode = 'weekly_tsom_today';
  }

  return {
    sicknessList,
    sicknessTier,
    hasGiOrNausea,
    fastingMode,
    isFastingToday: fastingMode !== 'none'
  };
}

/**
 * 3. Build complete Member Biometric, Archetype & Safety Blueprint
 */
function analyzeMemberBlueprint(profile = {}, dateObj = new Date()) {
  const age = Math.max(13, Math.min(95, parseInt(profile.age, 10) || 25));
  const sex = String(profile.sex || 'male').toLowerCase().startsWith('f') ? 'female' : 'male';
  const weightKg = Math.max(38, Math.min(180, parseFloat(profile.weight_kg) || (sex === 'female' ? 58 : 72)));
  const heightCm = Math.max(130, Math.min(220, parseFloat(profile.height_cm) || (sex === 'female' ? 163 : 175)));
  const bmi = Number((weightKg / Math.pow(heightCm / 100, 2)).toFixed(1));
  const waistCm = profile.waist_cm ? parseFloat(profile.waist_cm) : null;
  const targetWeightKg = profile.target_weight_kg ? parseFloat(profile.target_weight_kg) : null;
  const whtr = waistCm && heightCm ? Number((waistCm / heightCm).toFixed(2)) : null;
  const bodyFat = profile.body_fat_percentage ? parseFloat(profile.body_fat_percentage) : null;
  const fitnessLevel = Math.max(1, Math.min(10, parseInt(profile.fitness_level, 10) || 5));
  const totalWorkouts = parseInt(profile.total_workouts, 10) || 0;
  const streak = parseInt(profile.streak, 10) || 0;
  const sessionDuration = String(profile.session_duration_pref || 'standard').toLowerCase();
  const readinessEnergy = String(profile.readiness_energy || 'normal').toLowerCase();
  const goal = String(profile.goal || 'muscle_gain').toLowerCase();

  const ageBracket = age < 20 ? 'teen' : age >= 50 ? 'senior' : age >= 35 ? 'adult' : 'young_adult';

  let bodyFrame = 'athletic_lean';
  if (bmi < 18.5) bodyFrame = 'underweight';
  else if (
    bmi >= 27.5 ||
    (bodyFat && bodyFat >= (sex === 'female' ? 33 : 26)) ||
    (whtr && whtr >= 0.57)
  ) bodyFrame = 'overweight';

  // Archetype resolution (explicit training_style or smart inference)
  let trainingStyle = String(profile.training_style || profile.trainingStyle || 'balanced').toLowerCase().trim();
  if (!trainingStyle || trainingStyle === 'balanced') {
    if (age >= 55) trainingStyle = 'senior_wellness';
    else if (goal.includes('endurance') || goal.includes('cardio')) trainingStyle = 'aerobic';
    else if (goal.includes('perform')) trainingStyle = 'athlete';
    else if (goal.includes('health')) trainingStyle = age >= 45 ? 'senior_wellness' : 'balanced';
    else if (fitnessLevel >= 8) trainingStyle = 'trainer';
  }

  // Equipment environment
  let environment = String(profile.workout_environment || profile.workoutEnvironment || 'gym').toLowerCase();
  const equipAccess = parseJsonArray(profile.equipment_access).map(e => String(e).toLowerCase());
  if (equipAccess.includes('home') || equipAccess.includes('bodyweight_only')) environment = 'home';
  else if (equipAccess.includes('dumbbells_only')) environment = 'dumbbells_only';

  // Blocked safety conditions + Onboarding medical condition flags
  const blocked = new Set();
  const injuries = parseJsonArray(profile.injuries).map(x => String(x).toLowerCase());
  const conditions = parseJsonArray(profile.conditions).map(x => String(x).toLowerCase());
  const allClinical = [...injuries, ...conditions];
  let hasDiabetes = false;
  let hasPcos = false;
  let hasIbs = false;

  allClinical.forEach(c => {
    if (c.includes('knee')) blocked.add('knee_pain');
    if (c.includes('back') || c.includes('spine') || c.includes('lumbar')) blocked.add('back_pain');
    if (c.includes('shoulder') || c.includes('rotator')) blocked.add('shoulder_pain');
    if (c.includes('hypertens') || c.includes('pressure')) blocked.add('hypertension');
    if (c.includes('diabet') || c.includes('glucose') || c.includes('insulin')) hasDiabetes = true;
    if (c.includes('pcos')) hasPcos = true;
    if (c.includes('ibs') || c.includes('celiac') || c.includes('ulcer') || c.includes('stomach')) hasIbs = true;
  });

  const medicalFlags = { hasDiabetes, hasPcos, hasIbs, whtr, targetWeightKg };

  if (bodyFrame === 'overweight') blocked.add('overweight_joint');
  if (ageBracket === 'senior' || trainingStyle === 'senior_wellness') blocked.add('senior');
  if (ageBracket === 'teen') blocked.add('teen_spine');

  const health = detectHealthContext(profile, dateObj);

  // Calibrated numeric modifiers
  const fitnessScale = 0.55 + ((fitnessLevel - 1) / 9) * 0.80; // 0.55x -> 1.35x
  const ageScale = ageBracket === 'teen' ? 0.72 : (age >= 60 ? 0.68 : (age >= 50 ? 0.80 : (age >= 38 ? 0.90 : 1.0)));

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dayName = dayNames[dateObj.getDay()];

  // Build concise human summary tag
  const styleLabelMap = {
    balanced: 'Balanced Fitness',
    bodybuilding: 'Hypertrophy',
    athlete: 'Athletic Power',
    aerobic: 'Aerobic Conditioning',
    trainer: 'Pro / Trainer',
    yoga: 'Yoga & Mobility',
    boxer: 'Boxer / Fighter',
    senior_wellness: 'Longevity & Joint Care'
  };
  const styleLabel = styleLabelMap[trainingStyle] || 'Balanced';
  const frameLabel = bodyFrame === 'overweight' ? 'Joint-Safe Burn' : (bodyFrame === 'underweight' ? 'Mass Builder' : 'Calibrated Load');
  const envLabel = environment === 'home' ? 'Home' : (environment === 'dumbbells_only' ? 'Dumbbells' : 'Gym');
  const summaryPill = `${sex === 'female' ? 'Female' : 'Male'} · ${age}y · ${weightKg}kg · ${styleLabel} · ${frameLabel} · ${envLabel}`;

  return {
    age,
    ageBracket,
    sex,
    weightKg,
    heightCm,
    bmi,
    waistCm,
    whtr,
    targetWeightKg,
    bodyFat,
    bodyFrame,
    fitnessLevel,
    totalWorkouts,
    streak,
    sessionDuration,
    readinessEnergy,
    fitnessScale,
    ageScale,
    goal,
    trainingStyle,
    environment,
    blocked,
    medicalFlags,
    health,
    customSplit: profile.custom_split || null,
    dayIdx: dateObj.getDay(),
    dayName,
    summaryPill
  };
}

/**
 * Compute earned fitness level growth from completed workout history & streak
 */
function computeEarnedFitnessLevel(currentLevel, totalWorkouts, streak) {
  const base = Math.max(1, Math.min(10, parseInt(currentLevel, 10) || 4));
  // Every 6 logged workouts or 5-day streak advances readiness
  const historySuggested = Math.min(10, 2 + Math.floor((totalWorkouts || 0) / 6) + (streak >= 5 ? 1 : 0));
  return Math.max(base, historySuggested);
}

/**
 * 4. Decide Target Categories & Split Title for Today
 */
function resolveTargetSession(bp) {
  const { trainingStyle, dayIdx, dayName, sex, bodyFrame, goal, customSplit } = bp;

  // Custom user split on Balanced / Bodybuilding / Trainer days
  if (customSplit && customSplit[dayName] && ['balanced', 'bodybuilding', 'trainer'].includes(trainingStyle)) {
    const parts = Array.isArray(customSplit[dayName]) ? customSplit[dayName] : [customSplit[dayName]];
    if (parts.includes('Rest')) {
      return { title: `${dayName} Active Recovery & Mobility`, difficulty: 'Recovery', focus: 'Mobility & Posture', categories: [14, 9], count: 4 };
    }
    const nameToCat = {
      chest: 1, back: 2, shoulders: 3, biceps: 4, triceps: 5,
      legs: 6, glutes: 7, abs: 8, core: 9, forearms: 10, calves: 11, cardio: 12,
      boxing: 13, yoga: 14
    };
    const synergyMap = {
      1: [1, 3, 5],       // Chest pairs with Shoulders & Triceps
      2: [2, 4, 3],       // Back pairs with Biceps & Rear Delts
      3: [3, 1, 5],       // Shoulders pairs with Chest & Triceps
      4: [4, 2, 10],      // Biceps pairs with Back & Forearms
      5: [5, 1, 3],       // Triceps pairs with Chest & Shoulders
      6: [6, 7, 11],      // Legs pairs with Glutes & Calves
      7: [7, 6, 9],       // Glutes pairs with Legs & Core
      8: [8, 9],          // Abs pairs with Core
      9: [9, 8, 14],      // Core pairs with Abs & Mobility
      10: [10, 4, 2],     // Forearms pairs with Biceps & Back
      11: [11, 6, 7],     // Calves pairs with Legs & Glutes
      12: [12, 6, 9]      // Cardio pairs with Legs & Core
    };
    const mapped = parts.map(p => nameToCat[String(p).toLowerCase()]).filter(Boolean);
    const targetCount = trainingStyle === 'trainer' ? 6 : 5;
    if (mapped.length > 0) {
      // Expand focused single/dual splits (e.g. ["Back"]) across multiple movements of that muscle + direct synergists
      const expanded = [];
      mapped.forEach(c => { expanded.push(c, c); });
      if (sex === 'female' && mapped.includes(6) && !mapped.includes(7)) expanded.push(7, 7);
      mapped.forEach(c => {
        (synergyMap[c] || []).forEach(syn => {
          if (bodyFrame === 'underweight' && syn === 12) return;
          expanded.push(syn);
        });
      });
      if (bodyFrame === 'overweight' && !expanded.includes(12)) expanded.push(12);
      return {
        title: `${parts.join(' & ')} Precision Day`,
        difficulty: trainingStyle === 'trainer' ? 'Advanced' : (bp.ageBracket === 'teen' ? 'Youth Foundation' : 'Intermediate'),
        focus: parts.join(' & '),
        categories: expanded.slice(0, targetCount + 2),
        count: targetCount
      };
    }
  }

  // Dedicated Archetype Session Blueprints
  if (trainingStyle === 'boxer') {
    return {
      title: 'Fighter Conditioning & Combat Rounds',
      difficulty: bp.fitnessLevel >= 7 ? 'Pro Camp' : 'Fight Prep',
      focus: 'Combat & Core',
      categories: [13, 9, 1, 13, 12, 14],
      count: 6
    };
  }

  if (trainingStyle === 'yoga') {
    return {
      title: 'Vinyasa Yoga, Mobility & Breath',
      difficulty: 'Mindful Flow',
      focus: 'Mobility & Core',
      categories: [14, 14, 9, 14, 7, 14],
      count: 5
    };
  }

  if (trainingStyle === 'aerobic' || (goal.includes('endurance') && trainingStyle === 'balanced')) {
    return {
      title: 'Aerobic Engine & Conditioning Circuit',
      difficulty: bodyFrame === 'overweight' ? 'Joint-Safe Burn' : 'Cardio Stamina',
      focus: 'Cardio & Full Body',
      categories: [12, 6, 12, 1, 2, 12],
      count: 5
    };
  }

  if (trainingStyle === 'senior_wellness') {
    return {
      title: 'Longevity, Joint Strength & Balance',
      difficulty: 'Joint-Friendly',
      focus: 'Posture & Vitality',
      categories: [6, 2, 1, 12, 14],
      count: 5
    };
  }

  if (trainingStyle === 'athlete') {
    const athleticRotate = [
      { title: 'Athlete Lower Power & Agility', focus: 'Legs & Agility', categories: [6, 7, 12, 9, 11], count: 5 },
      { title: 'Athlete Upper Explosive & Core', focus: 'Push, Pull & Core', categories: [1, 2, 3, 13, 9], count: 5 }
    ];
    const pick = athleticRotate[dayIdx % athleticRotate.length];
    return { ...pick, difficulty: 'Athletic Performance' };
  }

  // Default Balanced / Bodybuilding / Pro Trainer Split (tailored by sex & frame!)
  const splitSchedule = sex === 'female'
    ? [
      { title: 'Glutes, Legs & Toning Sculpt', focus: 'Glutes & Legs', categories: [7, 6, 7, 9, 14], count: 5 },
      { title: 'Upper Posture, Core & Back', focus: 'Back & Shoulders', categories: [2, 3, 1, 9, 12], count: 5 },
      { title: 'Full-Body Athletic Tone', focus: 'Glutes & Core', categories: [7, 6, 1, 2, 9], count: 5 }
    ]
    : [
      { title: 'Upper Body Power & Core', focus: 'Chest & Arms', categories: [1, 3, 5, 8, 2], count: 5 },
      { title: 'Back Width & Biceps Peak', focus: 'Back & Biceps', categories: [2, 4, 10, 9, 14], count: 5 },
      { title: 'Lower Body Strength & Conditioning', focus: 'Legs & Glutes', categories: [6, 7, 11, 8, 12], count: 5 }
    ];

  const chosen = splitSchedule[dayIdx % splitSchedule.length];
  // Underweight hardgainers skip unnecessary extra cardio slot
  let cats = [...chosen.categories];
  if (bodyFrame === 'underweight') {
    cats = cats.map(c => (c === 12 ? (sex === 'female' ? 7 : 1) : c));
  } else if (bodyFrame === 'overweight' && !cats.includes(12)) {
    cats.push(12);
  }

  return {
    title: trainingStyle === 'trainer' ? `${chosen.title} (Pro)` : chosen.title,
    difficulty: trainingStyle === 'trainer' ? 'Pro Advanced' : (bp.ageBracket === 'teen' ? 'Youth Foundation' : 'Intermediate'),
    focus: chosen.focus,
    categories: cats,
    count: trainingStyle === 'trainer' ? 6 : 5
  };
}

/**
 * 5. Filter & Score Exercises Strictly for Safety + Deep Archetype Fit
 */
function isExerciseAllowed(ex, bp) {
  if (bp.age < (ex.min_age || 13) || bp.age > (ex.max_age || 90)) return false;

  // Check equipment compatibility
  const req = parseJsonArray(ex.equipment_required).map(x => String(x).toLowerCase());
  if (bp.environment === 'home') {
    const okHome = !ex.has_equipment || req.length === 0 || req.every(eq => HOME_EQUIPMENT.has(eq));
    if (!okHome) return false;
  } else if (bp.environment === 'dumbbells_only') {
    const okDb = !ex.has_equipment || req.length === 0 || req.every(eq => DUMBBELL_ONLY_EQUIPMENT.has(eq));
    if (!okDb) return false;
  }

  // Check injuries & conditions
  const bad = parseJsonArray(ex.bad_for_conditions).map(x => String(x).toLowerCase());
  for (const cond of bp.blocked) {
    if (bad.includes(cond)) return false;
  }

  // Strictly block high-impact movements for seniors, overweight joints, or knee issues
  if (ex.impact_level === 'high' && (bp.bodyFrame === 'overweight' || bp.ageBracket === 'senior' || bp.blocked.has('knee_pain'))) {
    return false;
  }

  // Teen safety guard: cap extreme difficulty spinal max lifts
  if (bp.ageBracket === 'teen' && (ex.difficulty_level || 5) > 7) return false;

  // Underweight / Hardgainer energy preservation: skip pure cardio machines/runs unless user explicitly chose Aerobic/Boxer
  if (bp.bodyFrame === 'underweight' && ex.category_id === 12 && !['aerobic', 'boxer'].includes(bp.trainingStyle)) {
    return false;
  }

  // GI / Stomach sickness or IBS flare safety guard
  if ((bp.health.hasGiOrNausea || bp.medicalFlags?.hasIbs) && ex.is_high_core_pressure) return false;

  return true;
}

function scoreExercise(ex, bp) {
  let score = Number(ex.effectiveness_score || 75);
  const styles = parseJsonArray(ex.sport_styles).map(s => String(s).toLowerCase());
  const eqLower = parseJsonArray(ex.equipment_required).map(x => String(x).toLowerCase());
  const isHomeOnlyEquip = !ex.has_equipment || eqLower.length === 0 || eqLower.every(eq => HOME_EQUIPMENT.has(eq));

  if (styles.includes(bp.trainingStyle)) score += 35;
  if (bp.sex === 'female' && ex.sex_focus === 'female_emphasis') score += 35;
  if (bp.environment === 'gym' && bp.trainingStyle !== 'yoga') {
    if (!isHomeOnlyEquip && bp.fitnessLevel >= 4 && !bp.blocked.has('senior')) score += 14;
  } else if (bp.environment === 'dumbbells_only') {
    if (eqLower.includes('dumbbells')) score += 15;
  }
  if (bp.bodyFrame === 'underweight') {
    if (ex.joints_involved === 'Compound' && ex.has_equipment) score += 35;
    if ((ex.difficulty_level || 5) <= 2) score -= 25;
  }
  if (bp.bodyFrame === 'overweight' && ex.impact_level === 'zero' && Number(ex.base_met_value || 4) >= 5.5) score += 25;
  if (bp.goal.includes('fat') && Number(ex.base_met_value || 4) >= 5.2 && ex.impact_level !== 'high') score += 12;
  if (bp.medicalFlags?.hasDiabetes && (ex.impact_level === 'zero' || ex.joints_involved === 'Compound')) score += 15;
  if (bp.medicalFlags?.hasPcos && ex.impact_level !== 'high' && (ex.sex_focus === 'female_emphasis' || ex.category_id === 7 || ex.category_id === 12)) score += 15;
  if (bp.ageBracket === 'senior' && ex.impact_level === 'zero') score += 20;
  if (bp.trainingStyle === 'trainer' && (ex.difficulty_level || 5) >= 6) score += 15;
  if (bp.fitnessLevel <= 4 && bp.bodyFrame !== 'underweight' && (ex.difficulty_level || 5) <= 4) score += 25;
  if (bp.fitnessLevel <= 4 && (ex.difficulty_level || 5) >= 8) score -= 30;
  return score;
}

/**
 * 6. Realistic Sets, Reps, Rest & Weight / Progressive Overload Prescription
 */
function prescribeExercise(ex, bp, logMap, allSafe, altMap = null, pickedIdsSet = null) {
  const isTime = ex.tracking_type === 'TIME';
  const isBodyweight = !ex.has_equipment || (ex.weight_ratio_male === 0 && ex.weight_ratio_female === 0);

  let sets = 3;
  let reps = isTime ? '45 sec' : '10-12';
  let restSeconds = 60;

  // Archetype & Goal Calibration
  if (bp.trainingStyle === 'yoga') {
    sets = 2;
    reps = isTime ? '60s slow hold' : '8 slow flows';
    restSeconds = 20;
  } else if (bp.trainingStyle === 'boxer') {
    sets = isTime ? 4 : 3;
    reps = isTime ? '2 min round' : '12-15 explosive';
    restSeconds = isTime ? 45 : 60;
  } else if (bp.trainingStyle === 'aerobic' || bp.goal.includes('endurance')) {
    sets = isTime ? 2 : 3;
    reps = isTime ? '12 min pace' : '15-20';
    restSeconds = 45;
  } else if (bp.ageBracket === 'senior' || bp.trainingStyle === 'senior_wellness') {
    sets = 2;
    reps = isTime ? '10 min gentle' : '10-12 controlled';
    restSeconds = 90;
  } else if (bp.ageBracket === 'teen') {
    sets = 3;
    reps = isTime ? '45 sec' : '10-15 form';
    restSeconds = 75;
  } else if (bp.bodyFrame === 'underweight') {
    sets = 3;
    reps = isTime ? '30 sec' : '8-10';
    restSeconds = 105;
  } else if (bp.goal.includes('fat') || bp.bodyFrame === 'overweight') {
    sets = 3;
    reps = isTime ? '15 min zone-2' : '12-15';
    restSeconds = 55;
  } else if (bp.trainingStyle === 'trainer' || bp.fitnessLevel >= 8) {
    sets = 4;
    reps = isTime ? '60 sec' : '8-10';
    restSeconds = 90;
  }

  // Hypertension & Diabetes pacing safety guard
  if (bp.blocked?.has('hypertension')) {
    restSeconds = Math.max(restSeconds, 75);
  }
  if (bp.medicalFlags?.hasDiabetes) {
    sets = Math.min(4, sets);
  }

  // Calibrate weight realistically + apply progressive overload from logs
  let weightLabel = 'Bodyweight';
  let progressionNote = null;

  if (isTime) {
    weightLabel = ex.impact_level === 'zero' ? 'Low Impact' : 'Moderate Pace';
  } else if (isBodyweight) {
    weightLabel = bp.ageBracket === 'senior' || bp.fitnessLevel <= 2 ? 'Bodyweight (Easy)' : 'Bodyweight';
  } else {
    const ratio = bp.sex === 'female' ? Number(ex.weight_ratio_female || 0.25) : Number(ex.weight_ratio_male || 0.45);
    const recent = logMap.get(String(ex.name || '').toLowerCase());
    const recentKg = recent ? parseFloat(String(recent.weight_kg || '').replace(/[^\d.]/g, '')) : NaN;

    let finalKg;
    if (
      Number.isFinite(recentKg) && recentKg > 0 &&
      bp.health.sicknessTier === 'none' &&
      !bp.health.isFastingToday &&
      !bp.blocked?.has('hypertension')
    ) {
      const inc = Number(ex.micro_load_increment_kg) || (recentKg < 15 ? 1 : 2.5);
      finalKg = roundWeight(recentKg + inc);
      progressionNote = `⬆ +${inc} kg progression from last session`;
    } else if (Number.isFinite(recentKg) && recentKg > 0 && bp.blocked?.has('hypertension')) {
      finalKg = roundWeight(recentKg);
      progressionNote = 'Maintaining controlled steady load (BP-Safe)';
    } else {
      finalKg = roundWeight(bp.weightKg * ratio * bp.fitnessScale * bp.ageScale);
    }

    const eq = parseJsonArray(ex.equipment_required).join(', ');
    weightLabel = eq.toLowerCase().includes('dumbbell')
      ? `${Math.max(2, finalKg)} kg (each hand)`
      : `${Math.max(5, finalKg)} kg`;
  }

  // Build verified alternatives: curated DB links first, then scored same-category safe matches, excluding moves already picked today
  const safeById = new Map((allSafe || []).map(s => [s.exercise_id, s]));
  const curatedIds = altMap ? (altMap.get(ex.exercise_id) || []) : [];
  const curatedSafe = curatedIds
    .map(id => safeById.get(id))
    .filter(c => c && c.exercise_id !== ex.exercise_id && (!pickedIdsSet || !pickedIdsSet.has(c.exercise_id)));

  const curatedSet = new Set(curatedSafe.map(c => c.exercise_id));
  const categoryExtras = (allSafe || [])
    .filter(c =>
      c.exercise_id !== ex.exercise_id &&
      c.category_id === ex.category_id &&
      !curatedSet.has(c.exercise_id) &&
      (!pickedIdsSet || !pickedIdsSet.has(c.exercise_id))
    )
    .sort((a, b) => scoreExercise(b, bp) - scoreExercise(a, bp));

  const catMatches = [...curatedSafe, ...categoryExtras]
    .slice(0, 3)
    .map(alt => ({
      id: String(alt.exercise_id),
      name: alt.name,
      equipment: parseJsonArray(alt.equipment_required).join(', ') || 'Bodyweight',
      gifUrl: alt.media_url || alt.gif_url || (alt.exercisedb_id ? `https://v2.exercisedb.io/image/${alt.exercisedb_id}` : null)
    }));

  const cuesText = parseJsonArray(ex.coaching_cues).filter(Boolean).slice(0, 2).join(' • ');
  const fullDesc = [
    progressionNote,
    ex.description,
    cuesText ? `Cues: ${cuesText}` : null
  ].filter(Boolean).join('\n\n');

  return {
    id: String(ex.exercise_id),
    exerciseId: ex.exercise_id,
    name: ex.name,
    sets,
    reps,
    weight: weightLabel,
    restSeconds,
    muscleGroup: ex.category_name || parseJsonArray(ex.primary_muscles)[0] || 'Full Body',
    isHighCorePressure: Boolean(ex.is_high_core_pressure),
    met: Number(ex.base_met_value || 5),
    description: fullDesc,
    equipment: parseJsonArray(ex.equipment_required).join(', ') || 'Bodyweight',
    emoji: ex.emoji || '🏋️',
    gifUrl: ex.media_url || ex.gif_url || (ex.exercisedb_id ? `https://v2.exercisedb.io/image/${ex.exercisedb_id}` : null),
    mediaType: ex.media_type || 'gif',
    alternatives: catMatches
  };
}

/**
 * 7. Apply Sickness & Ethiopian Fasting Safety Guardrails (Strict Safety Layer)
 */
function applySafetyAndFastingLayer(workout, bp) {
  const ctx = bp.health;
  // Collect injury & clinical safety guards from biometrics + onboarding + setup
  const guardEntries = [];
  if (bp.blocked?.has('knee_pain')) {
    guardEntries.push({
      badge: '🛡️ Knee-Safe Guard',
      adjustment: 'No squats/jumps/lunges',
      headline: 'Knee-Protected Exercise Selection',
      summary: 'High-impact plyometrics, deep squats, and lunges were filtered out to protect your knee joints.',
    });
  }
  if (bp.blocked?.has('back_pain')) {
    guardEntries.push({
      badge: '🛡️ Back-Safe Guard',
      adjustment: 'Spine-neutral lifts',
      headline: 'Lower-Back Safe Session',
      summary: 'Heavy axial spinal-loading lifts are excluded in favor of supported pulls and hip hinges.',
    });
  }
  if (bp.blocked?.has('shoulder_pain')) {
    guardEntries.push({
      badge: '🛡️ Shoulder-Safe Guard',
      adjustment: 'No heavy overhead',
      headline: 'Shoulder-Protected Selection',
      summary: 'Overhead barbell presses, dips, and impinging flys are excluded for cuff comfort.',
    });
  }
  if (bp.blocked?.has('hypertension')) {
    guardEntries.push({
      badge: '❤️ Blood-Pressure Safe Mode',
      adjustment: '75s+ rest · No Valsalva',
      headline: 'Blood-Pressure Paced Training',
      summary: 'Heavy breath-hold spinal lifts are excluded and rest windows extended to keep blood pressure steady.',
      timingAdvice: 'Focus on smooth exhales on every repetition and never hold your breath during exertion.',
    });
  }
  if (bp.medicalFlags?.hasIbs) {
    guardEntries.push({
      badge: '🌿 IBS Core-Comfort Guard',
      adjustment: 'No crunch compression',
      headline: 'Gut-Friendly Movement Plan',
      summary: 'High abdominal-pressure movements are filtered out for digestive comfort.',
    });
  }
  if (bp.medicalFlags?.hasDiabetes) {
    guardEntries.push({
      badge: '🩺 Diabetes Glucose-Pacing',
      adjustment: 'Steady metabolic pace',
      headline: 'Glycemic-Balanced Session',
      summary: 'Exercises are paced for steady glucose uptake without sudden hypoglycemia exhaustion spikes.',
      timingAdvice: 'Best trained 60–90 minutes after a balanced meal with water nearby.',
    });
  }
  if (bp.medicalFlags?.hasPcos) {
    guardEntries.push({
      badge: '💜 PCOS Hormone Balance',
      adjustment: 'Low-cortisol sculpting',
      headline: 'PCOS Insulin & Cortisol Plan',
      summary: 'Prioritizes controlled resistance and glute/metabolic toning without excess high-cortisol HIIT.',
    });
  }

  const meta = {
    active: false,
    severity: null,
    sicknessTier: ctx.sicknessTier,
    fastingMode: ctx.fastingMode,
    safetyGuards: guardEntries.map(g => g.badge),
    badges: [],
    adjustments: [],
    headline: null,
    summary: null,
    timingAdvice: null
  };

  if (ctx.sicknessTier === 'fever') {
    meta.active = true;
    meta.severity = 'danger';
    meta.badges.push('🤒 Fever Safety Mode');
    meta.adjustments.push('Heavy training paused', 'Zero-strain recovery');
    meta.headline = 'Rest & Fever Recovery Recommended';
    meta.summary = 'Exercising with a fever increases dehydration and cardiac strain. Coach AI replaced heavy lifting with gentle breathing and hydration.';
    return {
      ...workout,
      id: `${workout.id}_fever_recovery`,
      name: 'Fever Recovery & Deep Rest',
      difficulty: 'Rest Only',
      focus: 'Immunity & Rest',
      muscleGroups: ['Recovery', 'Mobility'],
      duration: 15,
      calories: 40,
      exerciseCount: FEVER_RECOVERY_EXERCISES.length,
      exercises: JSON.parse(JSON.stringify(FEVER_RECOVERY_EXERCISES)),
      adaptation: meta
    };
  }

  let exercises = [...workout.exercises];

  if (ctx.sicknessTier === 'respiratory_gi') {
    meta.active = true;
    meta.severity = 'warning';
    meta.badges.push(ctx.hasGiOrNausea ? '🤢 Stomach-Safe Mode' : '🤧 Light Recovery Mode');
    meta.adjustments.push('Max 2 sets', '-35% load', '+30s rest');
    meta.headline = 'Low-Strain Recovery Workout';
    meta.summary = ctx.hasGiOrNausea
      ? 'High core-pressure movements are excluded and intensity lowered by 35% to protect stomach comfort.'
      : 'Volume and load reduced by 35% with extended rest so your immune system keeps energy for healing.';
    workout.name = `${workout.name} (Light Recovery)`;
    workout.difficulty = 'Light / Recovery';
    exercises = exercises.slice(0, 3).map(ex => ({
      ...ex,
      sets: Math.min(2, ex.sets),
      weight: scaleWeightLabel(ex.weight, 0.65),
      restSeconds: ex.restSeconds + 30
    }));
  } else if (ctx.sicknessTier === 'fatigue') {
    meta.active = true;
    meta.severity = 'info';
    meta.badges.push('🔋 Active Deload Mode');
    meta.adjustments.push('-1 set/exercise', '-25% load');
    meta.headline = 'Active Recovery & Deload';
    meta.summary = 'Volume and weights are reduced by 25% to clear soreness and CNS fatigue.';
    workout.name = `${workout.name} (Deload)`;
    exercises = exercises.map(ex => ({
      ...ex,
      sets: Math.max(2, ex.sets - 1),
      weight: scaleWeightLabel(ex.weight, 0.75),
      restSeconds: ex.restSeconds + 15
    }));
  }

  if (ctx.isFastingToday) {
    meta.active = true;
    if (!meta.severity) meta.severity = 'fasting';
    if (ctx.fastingMode === 'ramadan') {
      meta.badges.push('🌙 Ramadan Protocol');
      meta.adjustments.push('Max 3 sets', '+20s rest', 'Dehydration guard');
      meta.timingAdvice = 'Best Time: Train 45–60 min before Iftar (light) or 1.5 hrs after Iftar with full water intake.';
      if (!meta.headline) {
        meta.headline = 'Ramadan Hydration-Safe Session';
        meta.summary = 'Sets are capped at 3 with extended rest to preserve strength while avoiding daylight dehydration.';
      }
      exercises = exercises.map(ex => ({
        ...ex,
        sets: Math.min(3, ex.sets),
        restSeconds: ex.restSeconds + 20
      }));
    } else {
      const label = ctx.fastingMode === 'series_tsom' ? '⛪ Series Fasting (Tsom)'
        : ctx.fastingMode === 'weekly_tsom_today' ? '⛪ Wed/Fri Tsom Protocol'
          : '🥗 Plant-Based Recovery';
      meta.badges.push(label);
      meta.adjustments.push('Max 3 sets', '+15s rest');
      meta.timingAdvice = 'Post-Workout: Pair within 45 min with Shiro, Misir, or Telba to support muscle repair on plant proteins.';
      if (!meta.headline) {
        meta.headline = 'Tsom Fasting Muscle-Preservation Plan';
        meta.summary = 'Volume is tuned to 3 crisp sets with +15s rest to protect lean muscle on fasting days.';
      }
      exercises = exercises.map(ex => ({
        ...ex,
        sets: Math.min(3, ex.sets),
        restSeconds: ex.restSeconds + 15
      }));
    }
  }

  // Activate injury / clinical safety surface whenever no acute sickness/fasting banner took priority
  if (!meta.active && guardEntries.length > 0) {
    meta.active = true;
    meta.severity = (bp.blocked?.has('knee_pain') || bp.blocked?.has('back_pain') || bp.blocked?.has('shoulder_pain') || bp.blocked?.has('hypertension') || bp.medicalFlags?.hasIbs)
      ? 'warning'
      : 'normal';
    meta.badges = guardEntries.slice(0, 2).map(g => g.badge);
    meta.adjustments = Array.from(new Set(guardEntries.map(g => g.adjustment))).slice(0, 3);
    meta.headline = guardEntries[0].headline;
    meta.summary = guardEntries.map(g => g.summary).join(' ');
    meta.timingAdvice = guardEntries.find(g => g.timingAdvice)?.timingAdvice || null;
  }

  // Recompute realistic duration & MET calories based on body weight
  const totalSets = exercises.reduce((s, e) => s + (e.sets || 3), 0);
  const restMin = exercises.reduce((s, e) => s + ((e.restSeconds || 60) * (e.sets || 3)), 0) / 60;
  const activeMin = totalSets * 1.4;
  const duration = Math.max(15, Math.round(activeMin + restMin));
  const avgMet = exercises.length > 0 ? exercises.reduce((s, e) => s + (e.met || 5), 0) / exercises.length : 5;
  const calories = Math.round((avgMet * 3.5 * bp.weightKg / 200) * (duration * 0.72));

  return {
    ...workout,
    exercises,
    exerciseCount: exercises.length,
    duration,
    calories,
    adaptation: meta
  };
}

/**
 * 8. Public Engine Entry Points (DB-Backed + Pure In-Memory Fallback)
 */
async function generatePersonalizedWorkoutFromDb(pool, profile = {}, recentLogs = [], dateObj = new Date()) {
  const bp = analyzeMemberBlueprint(profile, dateObj);
  const session = resolveTargetSession(bp);

  const [exResult, altResult] = await Promise.all([
    pool.query(`
      SELECT e.*, c.name AS category_name,
             em.media_url, em.media_type
      FROM exercises e
      LEFT JOIN exercise_categories c ON e.category_id = c.category_id
      LEFT JOIN LATERAL (
        SELECT media_url, media_type FROM exercise_media
        WHERE exercise_id = e.exercise_id ORDER BY sort_order ASC LIMIT 1
      ) em ON true
      ORDER BY e.effectiveness_score DESC, e.exercise_id ASC
    `),
    pool.query('SELECT exercise_id, alternative_id FROM exercise_alternatives').catch(() => ({ rows: [] })),
  ]);
  const rows = exResult.rows || [];
  const altMap = new Map();
  for (const r of (altResult.rows || [])) {
    if (!altMap.has(r.exercise_id)) altMap.set(r.exercise_id, []);
    altMap.get(r.exercise_id).push(r.alternative_id);
  }

  const safePool = rows.filter(ex => isExerciseAllowed(ex, bp));
  const logMap = new Map();
  (recentLogs || []).forEach(l => {
    const key = String(l.exercise_name || '').toLowerCase();
    if (key && !logMap.has(key)) logMap.set(key, l);
  });

  // Select top unique exercises matching requested category blueprint + anatomically related fallback
  const CATEGORY_SYNERGY_FALLBACK = {
    1: [3, 5, 2],
    2: [3, 4, 14],
    3: [1, 2, 14],
    4: [2, 10, 3],
    5: [1, 3],
    6: [7, 11, 14],
    7: [6, 9, 14],
    8: [9, 14],
    9: [8, 14],
    10: [4, 2],
    11: [6, 7],
    12: [14, 9],
    13: [12, 9, 1],
    14: [9, 7],
  };

  const picked = [];
  const usedIds = new Set();

  for (const catId of session.categories) {
    if (picked.length >= session.count) break;
    let candidates = safePool
      .filter(ex => ex.category_id === catId && !usedIds.has(ex.exercise_id))
      .sort((a, b) => scoreExercise(b, bp) - scoreExercise(a, bp));

    if (!candidates[0]) {
      const altCats = CATEGORY_SYNERGY_FALLBACK[catId] || [];
      for (const fallbackCat of altCats) {
        const fb = safePool
          .filter(ex => ex.category_id === fallbackCat && !usedIds.has(ex.exercise_id))
          .sort((a, b) => scoreExercise(b, bp) - scoreExercise(a, bp));
        if (fb[0]) {
          candidates = fb;
          break;
        }
      }
    }

    if (candidates[0]) {
      usedIds.add(candidates[0].exercise_id);
      picked.push(candidates[0]);
    }
  }

  // Fill remaining slots with highest-scoring style-compatible exercises if any category had fewer safe matches
  if (picked.length < session.count) {
    const extras = safePool
      .filter(ex => !usedIds.has(ex.exercise_id))
      .sort((a, b) => scoreExercise(b, bp) - scoreExercise(a, bp));
    for (const ex of extras) {
      if (picked.length >= session.count) break;
      usedIds.add(ex.exercise_id);
      picked.push(ex);
    }
  }

  const prescribed = picked.map(ex => prescribeExercise(ex, bp, logMap, safePool, altMap, usedIds));
  const muscleGroups = Array.from(new Set(prescribed.map(e => e.muscleGroup))).slice(0, 4);

  const totalWorkoutsNeededForNext = Math.max(1, (Math.max(1, (bp.fitnessLevel - 2)) * 6) - bp.totalWorkouts);
  const baseWorkout = {
    id: `ai_${bp.trainingStyle}_${bp.dayIdx}`,
    name: session.title,
    day: bp.dayName,
    difficulty: session.difficulty,
    focus: session.focus,
    muscleGroups: muscleGroups.length > 0 ? muscleGroups : ['Chest', 'Core'],
    exercises: prescribed,
    memberProfile: {
      sex: bp.sex,
      age: bp.age,
      ageBracket: bp.ageBracket,
      weightKg: bp.weightKg,
      heightCm: bp.heightCm,
      bmi: bp.bmi,
      bodyFrame: bp.bodyFrame,
      fitnessLevel: bp.fitnessLevel,
      totalWorkouts: bp.totalWorkouts,
      streak: bp.streak,
      workoutsToNextLevel: totalWorkoutsNeededForNext,
      sessionDuration: bp.sessionDuration,
      readinessEnergy: bp.readinessEnergy,
      goal: bp.goal,
      trainingStyle: bp.trainingStyle,
      environment: bp.environment,
      injuries: parseJsonArray(profile.injuries),
      summaryPill: bp.summaryPill
    }
  };

  // Session Duration Adjustment (Express 25m / Standard / Extended 60m)
  if (bp.sessionDuration === 'short') {
    baseWorkout.exercises = baseWorkout.exercises.slice(0, 3);
  } else if (bp.sessionDuration === 'extended' && baseWorkout.exercises.length < 6 && safePool.length > baseWorkout.exercises.length) {
    const usedSet = new Set(baseWorkout.exercises.map(e => e.exerciseId));
    const bonus = safePool.find(e => !usedSet.has(e.exercise_id));
    if (bonus) baseWorkout.exercises.push(prescribeExercise(bonus, bp, logMap, safePool));
  }

  // Readiness / Daily Energy Adjustment (Low Energy -15% load / Peak Energy +1 set if healthy)
  if (bp.readinessEnergy === 'low' && bp.health.sicknessTier === 'none') {
    baseWorkout.exercises = baseWorkout.exercises.map(ex => ({
      ...ex,
      weight: scaleWeightLabel(ex.weight, 0.85),
      restSeconds: ex.restSeconds + 15
    }));
  } else if (bp.readinessEnergy === 'peak' && bp.health.sicknessTier === 'none' && !bp.health.isFastingToday) {
    baseWorkout.exercises = baseWorkout.exercises.map((ex, i) => ({
      ...ex,
      sets: i < 2 ? Math.min(5, ex.sets + 1) : ex.sets
    }));
  }

  return applySafetyAndFastingLayer(baseWorkout, bp);
}

// Legacy synchronous adapter wrapper kept compatible with unit tests
function adaptWorkoutForProfile(profile = {}, dateObj = new Date()) {
  const bp = analyzeMemberBlueprint(profile, dateObj);
  const fallbackExercises = [
    { id: '1', name: 'Barbell Bench Press', sets: 4, reps: '8-10', weight: `${roundWeight(bp.weightKg * 0.75 * bp.fitnessScale)} kg`, restSeconds: 90, muscleGroup: 'Chest', isHighCorePressure: false, met: 5, description: 'Lower barbell to mid-chest with control and press up.', equipment: 'Barbell', emoji: '🏋️', gifUrl: 'https://v2.exercisedb.io/image/0025', alternatives: [] },
    { id: '18', name: 'Dumbbell Shoulder Press', sets: 3, reps: '10-12', weight: `${roundWeight(bp.weightKg * 0.2 * bp.fitnessScale)} kg`, restSeconds: 75, muscleGroup: 'Shoulders', isHighCorePressure: false, met: 4.5, description: 'Press dumbbells overhead smoothly.', equipment: 'Dumbbells', emoji: '💪', gifUrl: 'https://v2.exercisedb.io/image/0405', alternatives: [] },
    { id: '5', name: 'Cable Chest Fly', sets: 3, reps: '12-15', weight: `${roundWeight(bp.weightKg * 0.18 * bp.fitnessScale)} kg`, restSeconds: 60, muscleGroup: 'Chest', isHighCorePressure: false, met: 4, description: 'Bring handles together squeezing chest.', equipment: 'Cable Machine', emoji: '🦅', gifUrl: 'https://v2.exercisedb.io/image/0151', alternatives: [] },
    { id: '47', name: 'Hanging Leg Raise', sets: 3, reps: '15', weight: 'Bodyweight', restSeconds: 60, muscleGroup: 'Core', isHighCorePressure: true, met: 4.5, description: 'Raise legs controlled without swinging.', equipment: 'Pull-up Bar', emoji: '🤸', gifUrl: 'https://v2.exercisedb.io/image/0472', alternatives: [] }
  ];

  // Filter GI high-core-pressure before safety layer
  const filtered = bp.health.hasGiOrNausea
    ? fallbackExercises.filter(e => !e.isHighCorePressure)
    : fallbackExercises;

  if (bp.health.sicknessTier === 'fatigue') {
    filtered.push({ id: 'rec_mobility_1', name: 'Spine Mobility Stretch', sets: 2, reps: '3 min', weight: 'Bodyweight', restSeconds: 30, muscleGroup: 'Mobility', met: 2.5, description: 'Gentle mobility release.', equipment: 'Mat', emoji: '🧘', gifUrl: 'https://v2.exercisedb.io/image/1363', alternatives: [] });
  }

  return applySafetyAndFastingLayer({
    id: 'split_upper',
    name: 'Upper Body Power & Core',
    day: bp.dayName,
    difficulty: 'Intermediate',
    focus: 'Chest & Core',
    muscleGroups: ['Chest', 'Core', 'Shoulders'],
    exercises: filtered,
    memberProfile: {
      sex: bp.sex, age: bp.age, bodyFrame: bp.bodyFrame,
      trainingStyle: bp.trainingStyle, summaryPill: bp.summaryPill
    }
  }, bp);
}

module.exports = {
  analyzeMemberBlueprint,
  detectHealthContext,
  computeEarnedFitnessLevel,
  generatePersonalizedWorkoutFromDb,
  adaptWorkoutForProfile,
  scaleWeightLabel,
  roundWeight
};
