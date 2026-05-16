// ── API Configuration ────────────────────────────────────────────────────
// Replace 'YOUR_KEY_HERE' with your RapidAPI key from:
// https://rapidapi.com/justin-WFnsXH_t6/api/exercisedb

export const EXERCISEDB_CONFIG = {
  BASE_URL: 'https://exercisedb.p.rapidapi.com',
  HEADERS: {
    'X-RapidAPI-Key': '6bc4e9f762msh532657643967326p1097b5jsnd5a4249324aa',
    'X-RapidAPI-Host': 'exercisedb.p.rapidapi.com',
  },
};

// ── Exercise ID Mapping ──────────────────────────────────────────────────
// Maps our exercise names to ExerciseDB IDs for GIF lookups
export const EXERCISE_DB_MAP = {
  'Barbell Bench Press':    '0025',
  'Pull-Ups':               '0651',
  'Overhead Press':         '0431',
  'Cable Rows':             '0861',
  'Tricep Rope Pushdown':  '0862',
  'Face Pulls':             '0312',
  'Dumbbell Press':         '0289',
  'Push-Ups':               '0662',
  'Lat Pulldown':           '0450',
  'Dumbbell Shoulder Press':'0290',
  'Dumbbell Rows':          '0293',
  'Dips':                   '0274',
};

// ── Fetch Exercise GIF URL ───────────────────────────────────────────────
export const getExerciseGifUrl = (exerciseDbId) => {
  return `https://v2.exercisedb.io/image/${exerciseDbId}.gif`;
};

// ── Fetch Exercises from API ─────────────────────────────────────────────
export const fetchExercisesByBodyPart = async (bodyPart) => {
  try {
    const response = await fetch(
      `${EXERCISEDB_CONFIG.BASE_URL}/exercises/bodyPart/${bodyPart}?limit=10`,
      { headers: EXERCISEDB_CONFIG.HEADERS }
    );
    return await response.json();
  } catch (error) {
    console.warn('ExerciseDB fetch failed:', error);
    return [];
  }
};

export const fetchExerciseById = async (id) => {
  try {
    const response = await fetch(
      `${EXERCISEDB_CONFIG.BASE_URL}/exercises/exercise/${id}`,
      { headers: EXERCISEDB_CONFIG.HEADERS }
    );
    return await response.json();
  } catch (error) {
    console.warn('ExerciseDB fetch failed:', error);
    return null;
  }
};
