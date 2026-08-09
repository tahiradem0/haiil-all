const pool = require('./db');

/**
 * Comprehensive Exercise Seed — ~60 exercises across all major body categories.
 * Run with: node server/seed-full.js
 */
async function seedFull() {
  console.log('🌱 Starting FULL exercise data seed...');
  
  try {
    // 1. Ensure categories exist
    const CATEGORIES = [
      { name: 'Chest',      icon: '🫁', description: 'Pectoralis major and minor exercises', sort_order: 1 },
      { name: 'Back',       icon: '🔙', description: 'Latissimus dorsi, rhomboids, traps',   sort_order: 2 },
      { name: 'Shoulders',  icon: '💪', description: 'Deltoids and rotator cuff',            sort_order: 3 },
      { name: 'Biceps',     icon: '💪', description: 'Biceps brachii exercises',             sort_order: 4 },
      { name: 'Triceps',    icon: '💪', description: 'Triceps brachii exercises',            sort_order: 5 },
      { name: 'Legs',       icon: '🦵', description: 'Quadriceps, hamstrings, glutes',       sort_order: 6 },
      { name: 'Glutes',     icon: '🍑', description: 'Gluteus maximus, medius, minimus',     sort_order: 7 },
      { name: 'Abs',        icon: '🧱', description: 'Abdominals and obliques',              sort_order: 8 },
      { name: 'Core',       icon: '🧱', description: 'Core stabilizers and deep muscles',    sort_order: 9 },
      { name: 'Forearms',   icon: '🤝', description: 'Forearm flexors and extensors',        sort_order: 10 },
      { name: 'Calves',     icon: '🦶', description: 'Gastrocnemius and soleus',             sort_order: 11 },
      { name: 'Cardio',     icon: '❤️', description: 'Cardiovascular and conditioning',      sort_order: 12 },
    ];

    for (const cat of CATEGORIES) {
      await pool.query(`
        INSERT INTO exercise_categories (name, icon, description, sort_order)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (name) DO NOTHING
      `, [cat.name, cat.icon, cat.description, cat.sort_order]);
    }
    console.log('✅ Categories ensured');

    const catRes = await pool.query('SELECT * FROM exercise_categories');
    const categories = catRes.rows.reduce((acc, c) => ({...acc, [c.name]: c.category_id}), {});

    // 2. Full exercise library
    const exercises = [
      // ──── CHEST (8) ────────────────────────────────────────
      ex('Barbell Bench Press', ['Flat Bench Press'], 'Lie flat on bench. Lower bar to mid-chest. Press explosively.', ['Chest'], ['Shoulders', 'Triceps'], categories['Chest'], 'Barbell', 'Push', 6, 95, { strength: {sets:[4,5],reps:[3,5],restSeconds:180}, hypertrophy: {sets:[3,4],reps:[8,12],restSeconds:120} }),
      ex('Incline Barbell Bench Press', ['Incline Bench'], 'Set bench to 30-45°. Press barbell from upper chest.', ['Upper Chest'], ['Shoulders', 'Triceps'], categories['Chest'], 'Barbell', 'Push', 6, 90, { strength: {sets:[4,5],reps:[4,6],restSeconds:150}, hypertrophy: {sets:[3,4],reps:[8,12],restSeconds:120} }),
      ex('Dumbbell Bench Press', ['Flat DB Press'], 'Press dumbbells from chest level. Greater ROM than barbell.', ['Chest'], ['Shoulders', 'Triceps'], categories['Chest'], 'Dumbbells', 'Push', 5, 88),
      ex('Incline Dumbbell Press', ['Incline DB Press'], 'Set bench 30-45°. Press dumbbells targeting upper chest.', ['Upper Chest'], ['Shoulders', 'Triceps'], categories['Chest'], 'Dumbbells', 'Push', 5, 87),
      ex('Cable Chest Fly', ['Cable Fly', 'Cable Crossover'], 'Stand between cables. Bring handles together in an arc.', ['Chest'], ['Shoulders'], categories['Chest'], 'Cable Machine', 'Push', 4, 78),
      ex('Dumbbell Fly', ['Flat DB Fly'], 'Lie flat. Lower dumbbells in wide arc, squeeze chest at top.', ['Chest'], ['Shoulders'], categories['Chest'], 'Dumbbells', 'Push', 4, 75),
      ex('Push-Up', ['Press-Up'], 'Classic bodyweight chest exercise. Keep core tight throughout.', ['Chest'], ['Shoulders', 'Triceps', 'Core'], categories['Chest'], 'Bodyweight', 'Push', 3, 80),
      ex('Chest Dip', ['Dip'], 'Lean forward on parallel bars. Lower until stretch in chest.', ['Chest'], ['Triceps', 'Shoulders'], categories['Chest'], 'Parallel Bars', 'Push', 7, 88),

      // ──── BACK (8) ──────────────────────────────────────────
      ex('Barbell Deadlift', ['Conventional Deadlift'], 'Hinge at hips, grip bar. Drive through heels, lock out hips.', ['Back', 'Erector Spinae'], ['Hamstrings', 'Glutes', 'Traps', 'Core'], categories['Back'], 'Barbell', 'Pull', 8, 98, { strength: {sets:[3,5],reps:[1,5],restSeconds:240}, hypertrophy: {sets:[3,4],reps:[6,10],restSeconds:150} }),
      ex('Pull-Up', ['Chin-Up Overhand'], 'Hang from bar. Pull until chin clears bar. Lower with control.', ['Lats', 'Back'], ['Biceps', 'Forearms', 'Core'], categories['Back'], 'Pull-up Bar', 'Pull', 7, 92),
      ex('Barbell Bent-Over Row', ['Bent Row', 'BB Row'], 'Hinge forward 45°. Row barbell to lower chest/upper abs.', ['Back', 'Lats'], ['Biceps', 'Rear Delts'], categories['Back'], 'Barbell', 'Pull', 6, 90),
      ex('Seated Cable Row', ['Cable Row'], 'Sit at cable station. Pull handle to lower chest, squeeze back.', ['Back', 'Lats'], ['Biceps', 'Rear Delts'], categories['Back'], 'Cable Machine', 'Pull', 4, 82),
      ex('Lat Pulldown', ['Wide Grip Pulldown'], 'Pull bar to upper chest. Squeeze lats at bottom of movement.', ['Lats'], ['Biceps', 'Rear Delts'], categories['Back'], 'Cable Machine', 'Pull', 4, 85),
      ex('Dumbbell Single-Arm Row', ['DB Row', 'One-Arm Row'], 'Brace on bench. Row dumbbell to hip, squeeze lat.', ['Lats', 'Back'], ['Biceps', 'Rear Delts'], categories['Back'], 'Dumbbells', 'Pull', 4, 84),
      ex('T-Bar Row', ['Landmine Row'], 'Straddle the bar. Row to chest with neutral grip.', ['Back', 'Lats'], ['Biceps', 'Rear Delts'], categories['Back'], 'Barbell', 'Pull', 6, 87),
      ex('Face Pull', ['Rope Face Pull'], 'Pull rope to face level. External rotate at end position.', ['Rear Delts', 'Traps'], ['Rotator Cuff'], categories['Back'], 'Cable Machine', 'Pull', 3, 78),

      // ──── SHOULDERS (7) ──────────────────────────────────────
      ex('Overhead Press', ['Military Press', 'Barbell OHP'], 'Press barbell overhead from shoulders. Lock out at top.', ['Shoulders', 'Front Delts'], ['Triceps', 'Upper Chest', 'Core'], categories['Shoulders'], 'Barbell', 'Push', 7, 92),
      ex('Dumbbell Shoulder Press', ['Seated DB Press'], 'Press dumbbells overhead from shoulder height.', ['Shoulders'], ['Triceps'], categories['Shoulders'], 'Dumbbells', 'Push', 5, 88),
      ex('Lateral Raise', ['Side Raise', 'DB Lateral Raise'], 'Raise dumbbells to sides until arms are parallel to floor.', ['Side Delts'], ['Traps'], categories['Shoulders'], 'Dumbbells', 'Push', 3, 80),
      ex('Front Raise', ['DB Front Raise'], 'Raise dumbbells in front to eye level. Control the descent.', ['Front Delts'], ['Upper Chest'], categories['Shoulders'], 'Dumbbells', 'Push', 3, 72),
      ex('Arnold Press', ['Rotational Press'], 'Start palms facing you, rotate outward as you press overhead.', ['Shoulders'], ['Triceps'], categories['Shoulders'], 'Dumbbells', 'Push', 5, 85),
      ex('Reverse Pec Deck', ['Rear Delt Machine Fly'], 'Sit facing pad. Squeeze arms back targeting rear delts.', ['Rear Delts'], ['Traps'], categories['Shoulders'], 'Machine', 'Pull', 3, 74),
      ex('Cable Lateral Raise', ['Cable Side Raise'], 'Stand beside cable. Raise arm laterally with constant tension.', ['Side Delts'], ['Traps'], categories['Shoulders'], 'Cable Machine', 'Push', 3, 82),

      // ──── BICEPS (5) ─────────────────────────────────────────
      ex('Barbell Curl', ['BB Curl', 'Standing Curl'], 'Curl barbell from hip to shoulders. Keep elbows pinned.', ['Biceps'], ['Forearms'], categories['Biceps'], 'Barbell', 'Pull', 4, 88),
      ex('Dumbbell Curl', ['DB Bicep Curl'], 'Alternate curling dumbbells. Supinate at the top.', ['Biceps'], ['Forearms'], categories['Biceps'], 'Dumbbells', 'Pull', 3, 85),
      ex('Hammer Curl', ['Neutral Grip Curl'], 'Curl with neutral (palms facing in) grip. Hits brachialis.', ['Biceps', 'Brachialis'], ['Forearms'], categories['Biceps'], 'Dumbbells', 'Pull', 3, 82),
      ex('Preacher Curl', ['EZ Bar Preacher Curl'], 'Curl on preacher bench to isolate biceps. Full extension.', ['Biceps'], ['Forearms'], categories['Biceps'], 'EZ Bar', 'Pull', 4, 80),
      ex('Cable Curl', ['Cable Bicep Curl'], 'Curl cable bar from low position. Constant tension throughout.', ['Biceps'], ['Forearms'], categories['Biceps'], 'Cable Machine', 'Pull', 3, 78),

      // ──── TRICEPS (5) ────────────────────────────────────────
      ex('Tricep Pushdown', ['Cable Pushdown', 'Rope Pushdown'], 'Push cable down until arms fully extend. Squeeze triceps.', ['Triceps'], [], categories['Triceps'], 'Cable Machine', 'Push', 3, 82),
      ex('Close-Grip Bench Press', ['CGBP'], 'Bench press with narrow grip. Elbows close to body.', ['Triceps'], ['Chest', 'Shoulders'], categories['Triceps'], 'Barbell', 'Push', 6, 88),
      ex('Overhead Tricep Extension', ['DB Overhead Extension'], 'Hold dumbbell overhead. Lower behind head, extend arms.', ['Triceps'], [], categories['Triceps'], 'Dumbbells', 'Push', 4, 80),
      ex('Skull Crusher', ['Lying Tricep Extension'], 'Lie flat. Lower EZ bar to forehead, extend back up.', ['Triceps'], [], categories['Triceps'], 'EZ Bar', 'Push', 5, 85),
      ex('Diamond Push-Up', ['Close-Grip Push-Up'], 'Push-up with hands forming diamond shape under chest.', ['Triceps'], ['Chest', 'Shoulders'], categories['Triceps'], 'Bodyweight', 'Push', 5, 78),

      // ──── LEGS (8) ───────────────────────────────────────────
      ex('Barbell Back Squat', ['Squat', 'Back Squat'], 'Bar on upper back. Squat below parallel. Drive through heels.', ['Quadriceps', 'Glutes'], ['Hamstrings', 'Core', 'Calves'], categories['Legs'], 'Barbell', 'Squat', 7, 98, { strength: {sets:[4,5],reps:[3,5],restSeconds:240}, hypertrophy: {sets:[3,4],reps:[8,12],restSeconds:150} }),
      ex('Romanian Deadlift', ['RDL', 'Stiff-Leg Deadlift'], 'Hinge at hips with slight knee bend. Feel hamstring stretch.', ['Hamstrings', 'Glutes'], ['Erector Spinae'], categories['Legs'], 'Barbell', 'Hinge', 6, 90),
      ex('Leg Press', ['45° Leg Press'], 'Press platform away. Do not lock knees fully at the top.', ['Quadriceps'], ['Glutes', 'Hamstrings'], categories['Legs'], 'Machine', 'Push', 4, 82),
      ex('Bulgarian Split Squat', ['Rear Foot Elevated Split Squat'], 'Rear foot on bench. Lunge down until back knee nearly touches.', ['Quadriceps', 'Glutes'], ['Hamstrings', 'Core'], categories['Legs'], 'Dumbbells', 'Squat', 6, 88),
      ex('Leg Curl', ['Hamstring Curl'], 'Curl pad toward glutes. Squeeze hamstrings at peak contraction.', ['Hamstrings'], [], categories['Legs'], 'Machine', 'Pull', 3, 75),
      ex('Leg Extension', ['Quad Extension'], 'Extend legs until straight. Squeeze quadriceps at top.', ['Quadriceps'], [], categories['Legs'], 'Machine', 'Push', 3, 72),
      ex('Walking Lunges', ['Dumbbell Lunges'], 'Step forward into lunge. Alternate legs while walking.', ['Quadriceps', 'Glutes'], ['Hamstrings', 'Core'], categories['Legs'], 'Dumbbells', 'Squat', 5, 82),
      ex('Goblet Squat', ['KB Goblet Squat'], 'Hold dumbbell at chest. Squat deep with elbows inside knees.', ['Quadriceps', 'Glutes'], ['Core'], categories['Legs'], 'Dumbbells', 'Squat', 4, 78),

      // ──── GLUTES (4) ─────────────────────────────────────────
      ex('Hip Thrust', ['Barbell Hip Thrust'], 'Back on bench. Drive hips up with barbell across lap.', ['Glutes'], ['Hamstrings', 'Core'], categories['Glutes'], 'Barbell', 'Hinge', 5, 92),
      ex('Glute Bridge', ['BB Glute Bridge'], 'Lie flat. Drive hips up squeezing glutes at the top.', ['Glutes'], ['Hamstrings'], categories['Glutes'], 'Bodyweight', 'Hinge', 3, 78),
      ex('Cable Kickback', ['Glute Kickback'], 'Kick leg back against cable resistance. Squeeze glute.', ['Glutes'], ['Hamstrings'], categories['Glutes'], 'Cable Machine', 'Hinge', 3, 74),
      ex('Sumo Deadlift', ['Wide Stance Deadlift'], 'Wide stance. Grip between legs. Drive hips through.', ['Glutes', 'Inner Thighs'], ['Hamstrings', 'Back', 'Core'], categories['Glutes'], 'Barbell', 'Hinge', 7, 90),

      // ──── ABS (5) ────────────────────────────────────────────
      ex('Plank', ['Forearm Plank'], 'Hold position. Body straight from head to heels.', ['Abs', 'Core'], ['Shoulders', 'Glutes'], categories['Abs'], 'Bodyweight', 'Isometric', 3, 78),
      ex('Hanging Leg Raise', ['Leg Raise'], 'Hang from bar. Raise legs to 90° or higher. Control descent.', ['Lower Abs'], ['Hip Flexors', 'Core'], categories['Abs'], 'Pull-up Bar', 'Pull', 6, 85),
      ex('Cable Crunch', ['Kneeling Cable Crunch'], 'Kneel at cable. Crunch down bringing elbows toward knees.', ['Abs'], ['Obliques'], categories['Abs'], 'Cable Machine', 'Pull', 4, 80),
      ex('Russian Twist', ['Weighted Russian Twist'], 'Sit, lean back 45°. Rotate torso side to side with weight.', ['Obliques'], ['Core'], categories['Abs'], 'Dumbbells', 'Rotation', 4, 75),
      ex('Ab Rollout', ['Ab Wheel Rollout'], 'Kneel with ab wheel. Roll forward, extending body. Return.', ['Abs', 'Core'], ['Shoulders', 'Lats'], categories['Abs'], 'Ab Wheel', 'Push', 7, 88),

      // ──── CALVES (3) ─────────────────────────────────────────
      ex('Standing Calf Raise', ['Machine Calf Raise'], 'Rise onto toes. Pause at top. Full stretch at bottom.', ['Calves', 'Gastrocnemius'], [], categories['Calves'], 'Machine', 'Push', 3, 80),
      ex('Seated Calf Raise', ['Machine Seated Calf Raise'], 'Seated with pad on knees. Rise onto toes. Targets soleus.', ['Calves', 'Soleus'], [], categories['Calves'], 'Machine', 'Push', 2, 75),
      ex('Donkey Calf Raise', ['Bent-Over Calf Raise'], 'Lean forward. Rise onto toes with deep stretch.', ['Calves'], [], categories['Calves'], 'Machine', 'Push', 4, 78),

      // ──── FOREARMS (2) ───────────────────────────────────────
      ex('Wrist Curl', ['Barbell Wrist Curl'], 'Forearms on bench, palms up. Curl barbell with wrists.', ['Forearm Flexors'], [], categories['Forearms'], 'Barbell', 'Pull', 2, 70),
      ex('Reverse Wrist Curl', ['Barbell Reverse Wrist Curl'], 'Forearms on bench, palms down. Extend barbell with wrists.', ['Forearm Extensors'], [], categories['Forearms'], 'Barbell', 'Push', 2, 68),

      // ──── CARDIO (3) ─────────────────────────────────────────
      ex('Treadmill Running', ['Running', 'Jogging'], 'Steady-state or interval running on treadmill.', ['Cardiovascular'], ['Quadriceps', 'Calves', 'Core'], categories['Cardio'], 'Treadmill', 'Cardio', 3, 85),
      ex('Rowing Machine', ['Erg', 'Indoor Rower'], 'Full body cardio. Drive with legs, pull with back, finish with arms.', ['Cardiovascular', 'Back'], ['Legs', 'Biceps', 'Core'], categories['Cardio'], 'Rowing Machine', 'Cardio', 4, 90),
      ex('Battle Ropes', ['Rope Slams'], 'Alternate slamming heavy ropes. Full body conditioning.', ['Cardiovascular', 'Shoulders'], ['Core', 'Arms'], categories['Cardio'], 'Battle Ropes', 'Cardio', 5, 82),
    ];

    // 3. Clear existing exercises and re-seed
    console.log('🗑️  Clearing existing exercise data...');
    await pool.query('DELETE FROM exercise_media');
    await pool.query('DELETE FROM exercise_alternatives');
    await pool.query('DELETE FROM exercises');

    // 4. Insert all exercises
    let count = 0;
    for (const e of exercises) {
      const result = await pool.query(`
        INSERT INTO exercises (
          name, aliases, description, coaching_cues, category_id,
          primary_muscles, secondary_muscles, joints_involved, movement_pattern, plane_of_motion, laterality,
          equipment_required, has_equipment, environment, setup_position, space_required, difficulty_level, injury_risk,
          best_for_goals, bad_for_conditions, optimal_placement, effectiveness_score, tracking_type, optimal_ranges,
          base_met_value, calories_per_rep, cns_tax_score, muscle_damage_score, recovery_time_hours,
          progression_type, micro_load_increment_kg, activity_levels, require_kg, day_type
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9, $10, $11,
          $12, $13, $14, $15, $16, $17, $18,
          $19, $20, $21, $22, $23, $24,
          $25, $26, $27, $28, $29,
          $30, $31, $32, $33, $34
        ) RETURNING exercise_id
      `, [
        e.name, e.aliases, e.description, e.coaching_cues || [], e.category_id,
        e.primary_muscles, e.secondary_muscles, e.joints_involved, e.movement_pattern, e.plane_of_motion || 'Sagittal', e.laterality || 'Bilateral',
        e.equipment_required, e.has_equipment, e.environment || 'Gym', e.setup_position || 'Standing', e.space_required || 'Medium', e.difficulty_level, e.injury_risk || 'Medium',
        e.best_for_goals, e.bad_for_conditions || JSON.stringify([]), e.optimal_placement || 'Primary', e.effectiveness_score, e.tracking_type || 'WEIGHT_AND_REPS', JSON.stringify(e.optimal_ranges),
        e.base_met_value || 5.0, e.calories_per_rep || 1.0, e.cns_tax_score || 5, e.muscle_damage_score || 5, e.recovery_time_hours || 48,
        e.progression_type || 'Linear', e.micro_load_increment_kg || 2.5, JSON.stringify(e.activity_levels || {}), e.require_kg || null, e.day_type || 'full_body'
      ]);

      count++;
      console.log(`  ✅ [${count}/${exercises.length}] ${e.name}`);
    }

    // 5. Set up exercise alternatives (link related exercises by category)
    console.log('\n🔗 Linking exercise alternatives...');
    const allExercises = (await pool.query('SELECT exercise_id, name, category_id FROM exercises ORDER BY exercise_id')).rows;

    for (const ex of allExercises) {
      // Find alternatives: same category, different exercise
      const sameCategory = allExercises.filter(e => e.category_id === ex.category_id && e.exercise_id !== ex.exercise_id);
      const alts = sameCategory.slice(0, 3); // max 3 alternatives per exercise

      for (const alt of alts) {
        try {
          await pool.query(`
            INSERT INTO exercise_alternatives (exercise_id, alternative_id)
            VALUES ($1, $2)
            ON CONFLICT DO NOTHING
          `, [ex.exercise_id, alt.exercise_id]);
        } catch { /* skip duplicates */ }
      }
    }

    console.log(`\n🎉 SEED COMPLETE! Inserted ${count} exercises with categories and alternatives.`);
  } catch (err) {
    console.error('❌ Seeding error:', err);
  } finally {
    await pool.end();
  }
}

// Helper to build exercise objects
function ex(name, aliases, description, primaryMuscles, secondaryMuscles, category_id, equipment, movementPattern, difficulty, effectivenessScore, optimalRanges) {
  return {
    name,
    aliases,
    description,
    coaching_cues: [],
    category_id,
    primary_muscles: JSON.stringify(primaryMuscles),
    secondary_muscles: JSON.stringify(secondaryMuscles),
    joints_involved: primaryMuscles.length > 1 || secondaryMuscles.length > 1 ? 'Compound' : 'Isolation',
    movement_pattern: movementPattern,
    equipment_required: JSON.stringify([equipment]),
    has_equipment: equipment !== 'Bodyweight',
    difficulty_level: difficulty,
    effectiveness_score: effectivenessScore,
    optimal_ranges: optimalRanges || {
      strength: { sets: [3, 5], reps: [4, 6], restSeconds: 150 },
      hypertrophy: { sets: [3, 4], reps: [8, 12], restSeconds: 90 },
      endurance: { sets: [2, 3], reps: [15, 20], restSeconds: 60 }
    },
    best_for_goals: JSON.stringify(['Strength', 'Muscle Gain']),
    tracking_type: equipment === 'Bodyweight' ? 'BODYWEIGHT_REPS' : 'WEIGHT_AND_REPS',
  };
}

seedFull();
