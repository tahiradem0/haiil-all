/**
 * ExerciseDB GIF identifiers keyed by our canonical exercise name.
 *
 * The `exercises` table in production has no media/gif columns for most rows,
 * so workout payloads used to ship `gifUrl: null` and the mobile app fell back
 * to emojis. These ids are matched against ExerciseDB's public catalog and are
 * served through the backend `/workout-ai/gif/:id` proxy (which also disk-caches
 * the animation), so no API key is ever exposed to clients.
 *
 * Keep names in sync with `prisma`/`scripts` seed data.
 */
export const EXERCISE_GIF_IDS: Record<string, string> = {
  // Abs
  'Ab Rollout': '0103',
  'Cable Crunch': '0175',
  'Hanging Leg Raise': '0472',
  'Plank': '0464',
  'Russian Twist': '0687',

  // Back
  'Barbell Bent-Over Row': '0027',
  'Barbell Deadlift': '0032',
  'Dumbbell Single-Arm Row': '0292',
  'Face Pull': '0233',
  'Lat Pulldown': '2330',
  'Pull-Up': '0652',
  'Resistance Band Lat Pulldown': '1013',
  'Resistance Band Low Row': '0988',
  'Seated Cable Row': '0861',
  'T-Bar Row': '0606',

  // Biceps
  'Barbell Curl': '0031',
  'Cable Curl': '0868',
  'Dumbbell Curl': '0285',
  'Hammer Curl': '0313',
  'Preacher Curl': '0059',
  'Resistance Band Bicep Curl': '3123',

  // Boxing & Combat
  'Boxing Cross Power Punch': '2273',
  'Boxing Jab Conditioning': '2272',
  'Boxing Lead Hook': '2271',
  'Boxing Uppercut Combos': '2274',
  'Combat Jump Rope': '2612',
  'Fighter Burpee Conditioning': '0501',

  // Calves
  'Donkey Calf Raise': '0284',
  'Seated Calf Raise': '0088',
  'Standing Bodyweight Calf Raise': '1373',
  'Standing Calf Raise': '1490',

  // Cardio
  'Athletic Skater Hops': '3361',
  'Battle Ropes': '0128',
  'Elliptical Cross-Trainer': '2141',
  'Incline Power Treadmill Walk': '3666',
  'Mountain Climbers': '0630',
  // NOTE: ExerciseDB has no rowing-machine animation. `Rowing Machine` is
  // intentionally unmapped (it must never reuse the Seated Cable Row 0861 gif).
  'Stationary Bike Aerobic Spin': '2138',
  'Treadmill Running': '0684',

  // Chest
  'Barbell Bench Press': '0025',
  'Cable Chest Fly': '0227',
  'Chest Dip': '0251',
  'Dumbbell Bench Press': '0289',
  'Dumbbell Fly': '0308',
  'Incline Barbell Bench Press': '0047',
  'Incline Dumbbell Press': '0314',
  'Incline Wall/Bench Push-Up': '0493',
  'Push-Up': '0662',

  // Core
  'Plank-to-Side-Plank Core Rotation': '0664',
  'Side Plank Hip Adduction': '1775',

  // Forearms
  'Reverse Wrist Curl': '0082',
  'Wrist Curl': '0126',

  // Glutes
  'Band Hip Thrust (Glute Focus)': '3236',
  'Cable Kickback': '0860',
  'Glute Bridge': '1409',
  'Sumo Deadlift': '0117',

  // Legs
  'Barbell Back Squat': '0043',
  'Bodyweight Box / Chair Squat': '0750',
  'Bulgarian Split Squat': '0097',
  'Dumbbell Romanian Deadlift (Home/Gym)': '1459',
  'Goblet Squat': '0534',
  'Leg Curl': '0586',
  'Leg Extension': '0585',
  'Leg Press': '0739',
  'Romanian Deadlift': '0085',
  'Walking Lunges': '1460',

  // Shoulders
  'Arnold Press': '0287',
  'Cable Lateral Raise': '0178',
  'Dumbbell Shoulder Press': '0405',
  'Front Raise': '0310',
  'Lateral Raise': '0334',
  'Overhead Press': '0091',
  'Resistance Band Lateral Raise': '0977',
  'Resistance Band Reverse Fly': '0993',
  'Reverse Pec Deck': '0602',

  // Triceps
  'Band Close-Grip Tricep Press': '0998',
  'Chair / Bench Tricep Dip': '0129',
  'Close-Grip Bench Press': '0030',
  'Diamond Push-Up': '0283',
  'Overhead Tricep Extension': '1722',
  'Skull Crusher': '0060',
  'Tricep Pushdown': '1723',

  // Yoga & Mobility
  'Butterfly Yoga Pose': '1494',
  'Chest & Shoulder Posture Opener': '1271',
  'Neck & Cervical Mobility Stretch': '0462',
  'Pike-to-Cobra Yoga Flow': '3662',
  'Reclining Hamstring Yoga Release': '1511',
  'Seated Lower Back Decompression': '0690',
  'Seated Wide-Angle Yoga Flow': '1587',
  'Spine Mobility Stretch': '1363',
};

/**
 * Canonical aliases whose ExerciseDB animation is shared with another entry.
 * Kept separate so the GIF manifest contains one asset per ExerciseDB id.
 */
export const EXERCISE_GIF_ALIASES: Record<string, string> = {
  'Hip Thrust': 'Band Hip Thrust (Glute Focus)',
};

/** Resolve an ExerciseDB GIF id for a canonical exercise name. */
export const exerciseGifIdForName = (name?: string | null): string | null => {
  if (!name) return null;
  const direct = EXERCISE_GIF_IDS[name];
  if (direct) return direct;
  const alias = EXERCISE_GIF_ALIASES[name];
  return alias ? EXERCISE_GIF_IDS[alias] || null : null;
};

/** Build an ExerciseDB image URL for a known exercise name, if mapped. */
export const exerciseGifUrlForName = (name?: string | null): string | null => {
  const id = exerciseGifIdForName(name);
  return id ? `https://v2.exercisedb.io/image/${id}` : null;
};
