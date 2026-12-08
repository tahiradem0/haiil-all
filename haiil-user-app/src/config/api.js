import { getActiveApiBase } from '../utils/apiFailover';

// ── Exercise ID Mapping ──────────────────────────────────────────────────
// Maps our exercise names to ExerciseDB IDs for backend-proxied GIF lookups.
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

// ── Fetch Exercise GIF URL (proxied through backend so no API keys ship in client) ──
export const getExerciseGifUrl = (exerciseDbId) => {
  const cleanId = encodeURIComponent(String(exerciseDbId || '').trim());
  return `${getActiveApiBase()}/workout-ai/gif/${cleanId}`;
};
