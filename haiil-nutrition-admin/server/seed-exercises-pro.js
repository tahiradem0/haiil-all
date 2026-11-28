const pool = require('./db');
const fs = require('fs');
const path = require('path');

const VERIFIED_CATALOG_PATH = path.join(__dirname, '..', '..', 'scratch', 'verified_exercisedb.json');
const GIF_CACHE_DIR = path.join(__dirname, 'uploads', 'gifs');
const RAPID_API_KEY = process.env.RAPIDAPI_KEY || '6bc4e9f762msh532657643967326p1097b5jsnd5a4249324aa';

// 1. Verified ExerciseDB IDs for the 58 existing PostgreSQL exercises
const EXISTING_EXERCISE_UPDATES = {
  // Chest (cat 1)
  1:  { eid: '0025', emoji: '🏋️', impact: 'low', ratioM: 0.75, ratioF: 0.40, styles: ['balanced','bodybuilding','trainer','athlete'], bad: ['shoulder_pain'] },
  2:  { eid: '0047', emoji: '🏋️', impact: 'low', ratioM: 0.65, ratioF: 0.35, styles: ['balanced','bodybuilding','trainer'], bad: ['shoulder_pain'] },
  3:  { eid: '0289', emoji: '🏋️', impact: 'low', ratioM: 0.25, ratioF: 0.13, styles: ['balanced','bodybuilding','trainer','boxer'], bad: ['shoulder_pain'], cue: 'Each hand dumbbell weight' },
  4:  { eid: '0314', emoji: '💪', impact: 'low', ratioM: 0.22, ratioF: 0.12, styles: ['balanced','bodybuilding','trainer'], bad: ['shoulder_pain'] },
  5:  { eid: '0151', emoji: '🦅', impact: 'low', ratioM: 0.18, ratioF: 0.10, styles: ['balanced','bodybuilding','trainer','senior_wellness'], bad: [] },
  6:  { eid: '0308', emoji: '🦅', impact: 'low', ratioM: 0.14, ratioF: 0.08, styles: ['balanced','bodybuilding'], bad: ['shoulder_pain'] },
  7:  { eid: '0662', emoji: '💪', impact: 'low', ratioM: 0,    ratioF: 0,    styles: ['balanced','athlete','boxer','aerobic','yoga'], bad: [] },
  8:  { eid: '0040', emoji: '⬇️', impact: 'low', ratioM: 0,    ratioF: 0,    styles: ['balanced','bodybuilding','trainer','boxer'], bad: ['shoulder_pain','overweight_joint','senior'] },
  // Back (cat 2)
  9:  { eid: '0032', emoji: '🏋️', impact: 'low', ratioM: 1.05, ratioF: 0.65, styles: ['balanced','bodybuilding','trainer','athlete'], bad: ['back_pain','hypertension','teen_spine','senior'], corePressure: true },
  10: { eid: '0651', emoji: '🧗', impact: 'low', ratioM: 0,    ratioF: 0,    styles: ['balanced','bodybuilding','trainer','athlete','boxer'], bad: ['overweight_joint','shoulder_pain'] },
  11: { eid: '0027', emoji: '🏋️', impact: 'low', ratioM: 0.65, ratioF: 0.38, styles: ['balanced','bodybuilding','trainer','athlete'], bad: ['back_pain'], corePressure: true },
  12: { eid: '0159', emoji: '🚣', impact: 'zero', ratioM: 0.55, ratioF: 0.35, styles: ['balanced','bodybuilding','senior_wellness','boxer','aerobic'], bad: [] },
  13: { eid: '0150', emoji: '🧲', impact: 'zero', ratioM: 0.55, ratioF: 0.35, styles: ['balanced','bodybuilding','senior_wellness','athlete'], bad: [] },
  14: { eid: '0292', emoji: '💪', impact: 'zero', ratioM: 0.28, ratioF: 0.16, styles: ['balanced','bodybuilding','trainer','boxer'], bad: [] },
  15: { eid: '0606', emoji: '🏋️', impact: 'low', ratioM: 0.60, ratioF: 0.35, styles: ['balanced','bodybuilding','trainer'], bad: ['back_pain'] },
  16: { eid: '0178', emoji: '🎯', impact: 'zero', ratioM: 0.22, ratioF: 0.15, styles: ['balanced','bodybuilding','trainer','boxer','senior_wellness','yoga'], bad: [] },
  // Shoulders (cat 3)
  17: { eid: '0431', emoji: '🏋️', impact: 'low', ratioM: 0.45, ratioF: 0.25, styles: ['balanced','bodybuilding','trainer','athlete'], bad: ['shoulder_pain','back_pain','hypertension'] },
  18: { eid: '0405', emoji: '💪', impact: 'low', ratioM: 0.20, ratioF: 0.11, styles: ['balanced','bodybuilding','senior_wellness','boxer'], bad: ['shoulder_pain'] },
  19: { eid: '0334', emoji: '🦅', impact: 'zero', ratioM: 0.10, ratioF: 0.06, styles: ['balanced','bodybuilding','trainer','boxer','senior_wellness'], bad: [] },
  20: { eid: '0310', emoji: '🙌', impact: 'zero', ratioM: 0.10, ratioF: 0.06, styles: ['balanced','bodybuilding','boxer','senior_wellness'], bad: ['shoulder_pain'] },
  21: { eid: '0287', emoji: '🔄', impact: 'zero', ratioM: 0.16, ratioF: 0.09, styles: ['balanced','bodybuilding','trainer'], bad: ['shoulder_pain'] },
  22: { eid: '0602', emoji: '🦋', impact: 'zero', ratioM: 0.30, ratioF: 0.18, styles: ['balanced','bodybuilding','senior_wellness'], bad: [] },
  23: { eid: '0192', emoji: '⚡', impact: 'zero', ratioM: 0.10, ratioF: 0.06, styles: ['balanced','bodybuilding','trainer'], bad: [] },
  // Biceps (cat 4)
  24: { eid: '0031', emoji: '💪', impact: 'zero', ratioM: 0.35, ratioF: 0.20, styles: ['balanced','bodybuilding','trainer'], bad: [] },
  25: { eid: '0294', emoji: '💪', impact: 'zero', ratioM: 0.16, ratioF: 0.09, styles: ['balanced','bodybuilding','senior_wellness'], bad: [] },
  26: { eid: '0313', emoji: '🔨', impact: 'zero', ratioM: 0.16, ratioF: 0.09, styles: ['balanced','bodybuilding','boxer','senior_wellness'], bad: [] },
  27: { eid: '0070', emoji: '🏋️', impact: 'zero', ratioM: 0.30, ratioF: 0.18, styles: ['balanced','bodybuilding','trainer'], bad: [] },
  28: { eid: '0159', emoji: '⚡', impact: 'zero', ratioM: 0.25, ratioF: 0.15, styles: ['balanced','bodybuilding','senior_wellness'], bad: [] },
  // Triceps (cat 5)
  29: { eid: '0201', emoji: '⛓️', impact: 'zero', ratioM: 0.30, ratioF: 0.18, styles: ['balanced','bodybuilding','senior_wellness','boxer'], bad: [] },
  30: { eid: '0030', emoji: '🏋️', impact: 'low', ratioM: 0.65, ratioF: 0.35, styles: ['balanced','bodybuilding','trainer'], bad: ['shoulder_pain'] },
  31: { eid: '0337', emoji: '💪', impact: 'zero', ratioM: 0.18, ratioF: 0.10, styles: ['balanced','bodybuilding','senior_wellness'], bad: ['shoulder_pain'] },
  32: { eid: '0060', emoji: '💀', impact: 'zero', ratioM: 0.30, ratioF: 0.16, styles: ['balanced','bodybuilding','trainer'], bad: [] },
  33: { eid: '0283', emoji: '💎', impact: 'low', ratioM: 0,    ratioF: 0,    styles: ['balanced','athlete','boxer'], bad: ['senior'] },
  // Legs (cat 6)
  34: { eid: '0043', emoji: '🦵', impact: 'low', ratioM: 1.00, ratioF: 0.60, styles: ['balanced','bodybuilding','trainer','athlete'], bad: ['knee_pain','back_pain','teen_spine','senior'], corePressure: true },
  35: { eid: '0085', emoji: '🏋️', impact: 'low', ratioM: 0.85, ratioF: 0.55, styles: ['balanced','bodybuilding','trainer','athlete'], bad: ['back_pain'], corePressure: true },
  36: { eid: '0739', emoji: '🦿', impact: 'zero', ratioM: 1.30, ratioF: 0.85, styles: ['balanced','bodybuilding','senior_wellness'], bad: ['knee_pain','hypertension'] },
  37: { eid: '0410', emoji: '🔥', impact: 'low', ratioM: 0.22, ratioF: 0.15, styles: ['balanced','bodybuilding','trainer','athlete','boxer'], bad: ['knee_pain'] },
  38: { eid: '0599', emoji: '🦵', impact: 'zero', ratioM: 0.40, ratioF: 0.28, styles: ['balanced','bodybuilding','senior_wellness'], bad: [] },
  39: { eid: '0585', emoji: '🦵', impact: 'zero', ratioM: 0.45, ratioF: 0.30, styles: ['balanced','bodybuilding','senior_wellness'], bad: ['knee_pain'] },
  40: { eid: '1460', emoji: '🚶', impact: 'low', ratioM: 0.20, ratioF: 0.14, styles: ['balanced','athlete','aerobic','boxer'], bad: ['knee_pain'] },
  41: { eid: '0534', emoji: '🏺', impact: 'low', ratioM: 0.30, ratioF: 0.20, styles: ['balanced','bodybuilding','aerobic','senior_wellness'], bad: ['knee_pain'] },
  // Glutes (cat 7)
  42: { eid: '1409', emoji: '🍑', impact: 'zero', ratioM: 0.80, ratioF: 0.70, styles: ['balanced','bodybuilding','trainer','athlete'], bad: ['back_pain'], sexFocus: 'female_emphasis' },
  43: { eid: '3013', emoji: '🍑', impact: 'zero', ratioM: 0,    ratioF: 0,    styles: ['balanced','yoga','senior_wellness','aerobic'], bad: [], sexFocus: 'female_emphasis' },
  44: { eid: '0187', emoji: '🦵', impact: 'zero', ratioM: 0.18, ratioF: 0.14, styles: ['balanced','bodybuilding'], bad: [], sexFocus: 'female_emphasis' },
  45: { eid: '0115', emoji: '🏋️', impact: 'low', ratioM: 1.00, ratioF: 0.65, styles: ['balanced','bodybuilding','trainer','athlete'], bad: ['back_pain','knee_pain'], corePressure: true },
  // Abs (cat 8)
  46: { eid: '0464', emoji: '🧱', impact: 'zero', ratioM: 0,    ratioF: 0,    styles: ['balanced','yoga','boxer','athlete','aerobic','senior_wellness'], bad: [], corePressure: false },
  47: { eid: '0472', emoji: '🤸', impact: 'low', ratioM: 0,    ratioF: 0,    styles: ['balanced','bodybuilding','trainer','boxer','athlete'], bad: ['back_pain','senior'], corePressure: true },
  48: { eid: '0175', emoji: '🔥', impact: 'zero', ratioM: 0.35, ratioF: 0.22, styles: ['balanced','bodybuilding','trainer'], bad: ['back_pain'], corePressure: true },
  49: { eid: '0687', emoji: '🌪️', impact: 'zero', ratioM: 0.10, ratioF: 0.06, styles: ['balanced','boxer','athlete','aerobic'], bad: ['back_pain'], corePressure: true },
  50: { eid: '0857', emoji: '🎡', impact: 'low', ratioM: 0,    ratioF: 0,    styles: ['balanced','trainer','boxer'], bad: ['back_pain','shoulder_pain','senior'], corePressure: true },
  // Calves (cat 11)
  51: { eid: '0605', emoji: '🦶', impact: 'zero', ratioM: 0.50, ratioF: 0.35, styles: ['balanced','bodybuilding','athlete'], bad: [] },
  52: { eid: '0594', emoji: '🦶', impact: 'zero', ratioM: 0.40, ratioF: 0.28, styles: ['balanced','bodybuilding','senior_wellness'], bad: [] },
  53: { eid: '0293', emoji: '🦶', impact: 'zero', ratioM: 0.35, ratioF: 0.25, styles: ['balanced','bodybuilding'], bad: [] },
  // Forearms (cat 10)
  54: { eid: '0126', emoji: '🤝', impact: 'zero', ratioM: 0.22, ratioF: 0.12, styles: ['balanced','bodybuilding','boxer'], bad: [] },
  55: { eid: '0082', emoji: '🤝', impact: 'zero', ratioM: 0.18, ratioF: 0.10, styles: ['balanced','bodybuilding','boxer'], bad: [] },
  // Cardio (cat 12)
  56: { eid: '0685', emoji: '🏃', impact: 'high', ratioM: 0,    ratioF: 0,    styles: ['aerobic','athlete','boxer'], bad: ['knee_pain','overweight_joint','senior','back_pain'] },
  57: { eid: '0798', emoji: '🚣', impact: 'zero', ratioM: 0,    ratioF: 0,    styles: ['balanced','aerobic','athlete','boxer','senior_wellness'], bad: [] },
  58: { eid: '0630', emoji: '🌊', impact: 'low', ratioM: 0,    ratioF: 0,    styles: ['boxer','athlete','aerobic','trainer'], bad: ['shoulder_pain','senior'] },
};

// 2. Specialized Pro Exercises to Inject (Boxer/Fighter, Yoga/Mobility, Aerobics, Senior, Female Toning, Home/Teen)
const NEW_SPECIALIZED_EXERCISES = [
  // Category 13: Boxing & Combat
  {
    name: 'Boxing Jab Conditioning',
    description: 'Adopt balanced staggered boxing stance. Snap rapid lead-hand jabs straight from your chin, rotating hips and snapping guard back immediately.',
    cues: ['Keep non-punching hand glued to cheek', 'Exhale sharply on every jab', 'Stay light on the balls of your feet'],
    categoryId: 13, primary: ['Shoulders'], secondary: ['Core', 'Triceps'],
    joints: 'Compound', pattern: 'Push', equip: ['Bodyweight'], hasEquip: false, env: 'Both',
    diff: 4, risk: 'Low', goals: ['Fat Loss', 'Performance', 'Endurance'], bad: [],
    met: 8.5, eid: '2272', emoji: '🥊', impact: 'low', corePressure: false, minAge: 13, maxAge: 65,
    styles: ['boxer', 'athlete', 'aerobic'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'TIME'
  },
  {
    name: 'Boxing Cross Power Punch',
    description: 'Pivot your rear foot and drive your hips through to throw a sharp straight right cross, then snap back to high guard.',
    cues: ['Drive power from rear toe pivot through hip', 'Keep chin tucked behind lead shoulder'],
    categoryId: 13, primary: ['Shoulders', 'Chest'], secondary: ['Core', 'Triceps'],
    joints: 'Compound', pattern: 'Push', equip: ['Bodyweight'], hasEquip: false, env: 'Both',
    diff: 5, risk: 'Low', goals: ['Fat Loss', 'Performance', 'Endurance'], bad: ['shoulder_pain'],
    met: 9.0, eid: '2273', emoji: '🥊', impact: 'low', corePressure: false, minAge: 13, maxAge: 60,
    styles: ['boxer', 'athlete'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'TIME'
  },
  {
    name: 'Boxing Lead Hook',
    description: 'Bend lead elbow at 90 degrees parallel to the floor and pivot hips inward cleanly to deliver tight hooks without over-swinging.',
    cues: ['Elbow stays level with fist', 'Pivot lead hip and heel together'],
    categoryId: 13, primary: ['Shoulders', 'Core'], secondary: ['Back', 'Biceps'],
    joints: 'Compound', pattern: 'Rotation', equip: ['Bodyweight'], hasEquip: false, env: 'Both',
    diff: 5, risk: 'Low', goals: ['Fat Loss', 'Performance'], bad: ['shoulder_pain'],
    met: 8.8, eid: '2271', emoji: '🥊', impact: 'low', corePressure: false, minAge: 13, maxAge: 60,
    styles: ['boxer', 'athlete'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'TIME'
  },
  {
    name: 'Boxing Uppercut Combos',
    description: 'Dip slightly at knees and drive upward punches from the legs through your core at rapid combat tempo.',
    cues: ['Generate upward snap from legs, not just arms', 'Alternate left-right uppercuts cleanly'],
    categoryId: 13, primary: ['Shoulders', 'Core'], secondary: ['Biceps', 'Quads'],
    joints: 'Compound', pattern: 'Push', equip: ['Bodyweight'], hasEquip: false, env: 'Both',
    diff: 5, risk: 'Low', goals: ['Fat Loss', 'Performance'], bad: ['shoulder_pain'],
    met: 9.2, eid: '2274', emoji: '🥊', impact: 'low', corePressure: false, minAge: 13, maxAge: 60,
    styles: ['boxer', 'athlete'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'TIME'
  },
  {
    name: 'Fighter Burpee Conditioning',
    description: 'Drop hands to floor, kick legs cleanly into plank, control push-up optional, and pop rapidly back into a fighter stance.',
    cues: ['Keep core braced in plank so lower back never sags', 'Land softly on balls of feet'],
    categoryId: 13, primary: ['Full Body'], secondary: ['Chest', 'Core', 'Quads'],
    joints: 'Compound', pattern: 'Full Body', equip: ['Bodyweight'], hasEquip: false, env: 'Both',
    diff: 7, risk: 'Medium', goals: ['Fat Loss', 'Performance', 'Endurance'], bad: ['knee_pain', 'back_pain', 'overweight_joint', 'senior', 'hypertension'],
    met: 10.5, eid: '1160', emoji: '🔥', impact: 'high', corePressure: true, minAge: 14, maxAge: 48,
    styles: ['boxer', 'athlete', 'aerobic', 'trainer'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'BODYWEIGHT_REPS'
  },
  {
    name: 'Combat Jump Rope',
    description: 'Jump lightly 1-2 inches off the floor turning wrists smoothly to build boxer footwork, ankle stiffness, and aerobic engine.',
    cues: ['Stay tall and bounce gently from ankles', 'Keep elbows tucked close to ribs'],
    categoryId: 13, primary: ['Calves', 'Cardio'], secondary: ['Shoulders', 'Core'],
    joints: 'Compound', pattern: 'Cardio', equip: ['Jump Rope'], hasEquip: true, env: 'Both',
    diff: 5, risk: 'Low', goals: ['Fat Loss', 'Endurance', 'Performance'], bad: ['knee_pain', 'overweight_joint', 'senior'],
    met: 11.0, eid: '2612', emoji: '🪢', impact: 'high', corePressure: false, minAge: 13, maxAge: 52,
    styles: ['boxer', 'athlete', 'aerobic'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'TIME'
  },

  // Category 14: Yoga & Mobility
  {
    name: 'Butterfly Yoga Pose',
    description: 'Sit tall with soles of feet pressed together, gently lowering knees outward while breathing deeply into tight hips and lower back.',
    cues: ['Lengthen spine upward on inhale', 'Soften knees downward on slow exhale'],
    categoryId: 14, primary: ['Glutes'], secondary: ['Core'],
    joints: 'Mobility', pattern: 'Stretch', equip: ['Mat'], hasEquip: false, env: 'Home',
    diff: 2, risk: 'Low', goals: ['Health Improvement', 'Fat Loss', 'Endurance'], bad: [],
    met: 2.8, eid: '1494', emoji: '🧘', impact: 'zero', corePressure: false, minAge: 13, maxAge: 90,
    styles: ['yoga', 'senior_wellness', 'recovery', 'balanced'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'TIME'
  },
  {
    name: 'Seated Wide-Angle Yoga Flow',
    description: 'Extend legs comfortably in a wide V and hinge gently forward with a long spine to decompress hamstrings and pelvic tightness.',
    cues: ['Flex toes gently upward', 'Never round lower back aggressively'],
    categoryId: 14, primary: ['Hamstrings'], secondary: ['Back', 'Glutes'],
    joints: 'Mobility', pattern: 'Stretch', equip: ['Mat'], hasEquip: false, env: 'Home',
    diff: 3, risk: 'Low', goals: ['Health Improvement', 'Endurance'], bad: [],
    met: 3.0, eid: '1587', emoji: '🧘', impact: 'zero', corePressure: false, minAge: 13, maxAge: 85,
    styles: ['yoga', 'senior_wellness', 'recovery'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'TIME'
  },
  {
    name: 'Spine Mobility Stretch',
    description: 'Sit tall with legs forward and articulate slowly through each vertebra from crown of head forward, exhaling into full back release.',
    cues: ['Inhale tall before rounding forward', 'Relax neck and shoulders completely'],
    categoryId: 14, primary: ['Back'], secondary: ['Core', 'Hamstrings'],
    joints: 'Mobility', pattern: 'Stretch', equip: ['Mat'], hasEquip: false, env: 'Home',
    diff: 2, risk: 'Low', goals: ['Health Improvement'], bad: [],
    met: 2.5, eid: '1363', emoji: '🧘', impact: 'zero', corePressure: false, minAge: 13, maxAge: 90,
    styles: ['yoga', 'senior_wellness', 'recovery', 'boxer'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'TIME'
  },
  {
    name: 'Pike-to-Cobra Yoga Flow',
    description: 'Flow seamlessly from downward-facing pike into chest-opening cobra stretch, building shoulder stability, core strength, and spinal flexibility.',
    cues: ['Press palms firmly into mat', 'Pull chest through shoulders in cobra'],
    categoryId: 14, primary: ['Core', 'Shoulders'], secondary: ['Back', 'Chest'],
    joints: 'Compound', pattern: 'Mobility', equip: ['Mat'], hasEquip: false, env: 'Home',
    diff: 4, risk: 'Low', goals: ['Health Improvement', 'Endurance', 'Performance'], bad: ['shoulder_pain'],
    met: 4.5, eid: '3662', emoji: '🐍', impact: 'zero', corePressure: false, minAge: 13, maxAge: 68,
    styles: ['yoga', 'athlete', 'balanced'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'BODYWEIGHT_REPS'
  },
  {
    name: 'Reclining Hamstring Yoga Release',
    description: 'Lie flat on your back and gently extend one leg overhead using a strap or towel to release hamstring and sciatic tension safely.',
    cues: ['Keep opposite hip anchored to mat', 'Hold 30 seconds per leg with slow breathing'],
    categoryId: 14, primary: ['Hamstrings'], secondary: ['Calves'],
    joints: 'Mobility', pattern: 'Stretch', equip: ['Mat'], hasEquip: false, env: 'Home',
    diff: 2, risk: 'Low', goals: ['Health Improvement'], bad: [],
    met: 2.4, eid: '1582', emoji: '🧘', impact: 'zero', corePressure: false, minAge: 13, maxAge: 90,
    styles: ['yoga', 'senior_wellness', 'recovery', 'aerobic'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'TIME'
  },
  {
    name: 'Seated Lower Back Decompression',
    description: 'Seated gentle forward fold releasing lumbar tightness after sitting or training.',
    cues: ['Let head hang heavy and breathe into lower ribs'],
    categoryId: 14, primary: ['Back'], secondary: [],
    joints: 'Mobility', pattern: 'Stretch', equip: ['Bodyweight'], hasEquip: false, env: 'Both',
    diff: 1, risk: 'Low', goals: ['Health Improvement'], bad: [],
    met: 2.2, eid: '0690', emoji: '🌿', impact: 'zero', corePressure: false, minAge: 13, maxAge: 95,
    styles: ['yoga', 'senior_wellness', 'recovery'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'TIME'
  },
  {
    name: 'Chest & Shoulder Posture Opener',
    description: 'Open tight pectoral and anterior deltoid fibers to restore upright posture and relieve neck tension.',
    cues: ['Draw shoulder blades gently downward'],
    categoryId: 14, primary: ['Chest', 'Shoulders'], secondary: [],
    joints: 'Mobility', pattern: 'Stretch', equip: ['Bodyweight'], hasEquip: false, env: 'Both',
    diff: 1, risk: 'Low', goals: ['Health Improvement'], bad: [],
    met: 2.2, eid: '1271', emoji: '🙆', impact: 'zero', corePressure: false, minAge: 13, maxAge: 95,
    styles: ['yoga', 'senior_wellness', 'recovery', 'balanced'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'TIME'
  },
  {
    name: 'Neck & Cervical Mobility Stretch',
    description: 'Gentle controlled cervical flexion and extension relieving upper-trap tension.',
    cues: ['Move smoothly without jerking neck'],
    categoryId: 14, primary: ['Shoulders'], secondary: [],
    joints: 'Mobility', pattern: 'Stretch', equip: ['Bodyweight'], hasEquip: false, env: 'Both',
    diff: 1, risk: 'Low', goals: ['Health Improvement'], bad: [],
    met: 2.0, eid: '0462', emoji: '🧘', impact: 'zero', corePressure: false, minAge: 13, maxAge: 95,
    styles: ['yoga', 'senior_wellness', 'recovery'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'TIME'
  },

  // Joint-Friendly Low-Impact Cardio / Fat-Loss / Aerobic (cat 12)
  {
    name: 'Incline Power Treadmill Walk',
    description: 'Brisk walking on a 5-10% treadmill incline burning maximal calories while protecting knees and ankles from pounding impact.',
    cues: ['Keep posture tall without hanging onto handrails', 'Maintain steady conversational Zone-2 pace'],
    categoryId: 12, primary: ['Cardio'], secondary: ['Glutes', 'Calves'],
    joints: 'Compound', pattern: 'Cardio', equip: ['Treadmill'], hasEquip: true, env: 'Gym',
    diff: 3, risk: 'Low', goals: ['Fat Loss', 'Endurance', 'Health Improvement'], bad: [],
    met: 6.5, eid: '3666', emoji: '🚶', impact: 'zero', corePressure: false, minAge: 13, maxAge: 85,
    styles: ['aerobic', 'balanced', 'senior_wellness', 'fat_loss'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'TIME'
  },
  {
    name: 'Stationary Bike Aerobic Spin',
    description: 'Smooth zero-impact cycling at steady resistance for fat oxidation, leg stamina, and cardiovascular longevity.',
    cues: ['Adjust saddle height to hip bone', 'Maintain 75-90 RPM smooth cadence'],
    categoryId: 12, primary: ['Cardio'], secondary: ['Quads'],
    joints: 'Compound', pattern: 'Cardio', equip: ['Stationary Bike'], hasEquip: true, env: 'Gym',
    diff: 3, risk: 'Low', goals: ['Fat Loss', 'Endurance', 'Health Improvement'], bad: [],
    met: 7.0, eid: '0798', emoji: '🚴', impact: 'zero', corePressure: false, minAge: 13, maxAge: 90,
    styles: ['aerobic', 'senior_wellness', 'balanced', 'recovery'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'TIME'
  },
  {
    name: 'Elliptical Cross-Trainer',
    description: 'Full-body zero-impact gliding stride combining arm push-pull with leg endurance.',
    cues: ['Drive heels flat into pedals and pump handles'],
    categoryId: 12, primary: ['Cardio'], secondary: ['Quads', 'Shoulders'],
    joints: 'Compound', pattern: 'Cardio', equip: ['Elliptical'], hasEquip: true, env: 'Gym',
    diff: 3, risk: 'Low', goals: ['Fat Loss', 'Endurance', 'Health Improvement'], bad: [],
    met: 6.8, eid: '2141', emoji: '🏃', impact: 'zero', corePressure: false, minAge: 13, maxAge: 85,
    styles: ['aerobic', 'senior_wellness', 'balanced'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'TIME'
  },
  {
    name: 'Mountain Climbers',
    description: 'Hold a strong high plank and rapidly drive alternating knees toward chest at athletic cardio tempo.',
    cues: ['Keep hips level without bouncing upward', 'Engage core continuously'],
    categoryId: 12, primary: ['Cardio', 'Core'], secondary: ['Shoulders', 'Quads'],
    joints: 'Compound', pattern: 'Cardio', equip: ['Bodyweight'], hasEquip: false, env: 'Home',
    diff: 5, risk: 'Low', goals: ['Fat Loss', 'Endurance', 'Performance'], bad: ['shoulder_pain', 'senior'],
    met: 8.5, eid: '0630', emoji: '⛰️', impact: 'low', corePressure: true, minAge: 13, maxAge: 55,
    styles: ['aerobic', 'boxer', 'athlete', 'balanced'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'TIME'
  },
  {
    name: 'Athletic Skater Hops',
    description: 'Bound laterally from foot to foot in a low athletic crouch to train agility, glute medius power, and anaerobic stamina.',
    cues: ['Stick each landing silently with knee aligned over toes'],
    categoryId: 12, primary: ['Glutes', 'Cardio'], secondary: ['Quads', 'Calves'],
    joints: 'Compound', pattern: 'Agility', equip: ['Bodyweight'], hasEquip: false, env: 'Home',
    diff: 6, risk: 'Medium', goals: ['Fat Loss', 'Performance', 'Endurance'], bad: ['knee_pain', 'overweight_joint', 'senior'],
    met: 9.0, eid: '3361', emoji: '⚡', impact: 'high', corePressure: false, minAge: 13, maxAge: 48,
    styles: ['athlete', 'boxer', 'aerobic'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'TIME'
  },

  // Senior / Beginner / Home / Female Toning Additions
  {
    name: 'Incline Wall/Bench Push-Up',
    description: 'Joint-friendly push-up pressing hands from a wall or sturdy bench so seniors and beginners build chest strength safely.',
    cues: ['Keep body in one straight line from head to heels'],
    categoryId: 1, primary: ['Chest'], secondary: ['Shoulders', 'Triceps'],
    joints: 'Compound', pattern: 'Push', equip: ['Bodyweight'], hasEquip: false, env: 'Home',
    diff: 2, risk: 'Low', goals: ['Health Improvement', 'Fat Loss', 'Strength'], bad: [],
    met: 3.5, eid: '3785', emoji: '💪', impact: 'zero', corePressure: false, minAge: 13, maxAge: 95,
    styles: ['senior_wellness', 'balanced', 'yoga', 'recovery'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'BODYWEIGHT_REPS'
  },
  {
    name: 'Bodyweight Box / Chair Squat',
    description: 'Controlled sit-back onto a bench or sturdy chair to train functional leg strength and hip mobility with zero knee overload.',
    cues: ['Sit hips back gently until glutes tap bench, drive through heels'],
    categoryId: 6, primary: ['Quads', 'Glutes'], secondary: ['Core'],
    joints: 'Compound', pattern: 'Squat', equip: ['Bodyweight'], hasEquip: false, env: 'Home',
    diff: 2, risk: 'Low', goals: ['Health Improvement', 'Fat Loss', 'Endurance'], bad: ['knee_pain'],
    met: 4.5, eid: '0026', emoji: '🪑', impact: 'zero', corePressure: false, minAge: 13, maxAge: 95,
    styles: ['senior_wellness', 'balanced', 'aerobic', 'recovery'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'BODYWEIGHT_REPS'
  },
  {
    name: 'Side Plank Hip Adduction',
    description: 'Hold a stable side plank while lifting bottom/top leg with control to sculpt obliques, outer glutes, and hip stability.',
    cues: ['Keep shoulder stacked directly over elbow'],
    categoryId: 9, primary: ['Core', 'Glutes'], secondary: [],
    joints: 'Isolation', pattern: 'Anti-Lateral', equip: ['Mat'], hasEquip: false, env: 'Home',
    diff: 4, risk: 'Low', goals: ['Fat Loss', 'Performance', 'Health Improvement'], bad: ['shoulder_pain'],
    met: 4.0, eid: '1775', emoji: '🧱', impact: 'zero', corePressure: false, minAge: 13, maxAge: 65,
    styles: ['yoga', 'athlete', 'balanced', 'boxer'], sexFocus: 'female_emphasis', ratioM: 0, ratioF: 0, tracking: 'BODYWEIGHT_REPS'
  },
  {
    name: 'Band Hip Thrust (Glute Focus)',
    description: 'Kneeling or banded hip thrust locking glutes at top extension for shape, hip power, and lower-back protection.',
    cues: ['Pause 2 seconds at peak glute squeeze'],
    categoryId: 7, primary: ['Glutes'], secondary: ['Hamstrings'],
    joints: 'Compound', pattern: 'Hinge', equip: ['Resistance Band'], hasEquip: true, env: 'Home',
    diff: 3, risk: 'Low', goals: ['Muscle Gain', 'Fat Loss', 'Health Improvement'], bad: [],
    met: 4.2, eid: '3236', emoji: '🍑', impact: 'zero', corePressure: false, minAge: 13, maxAge: 80,
    styles: ['balanced', 'bodybuilding', 'senior_wellness', 'yoga'], sexFocus: 'female_emphasis', ratioM: 0, ratioF: 0, tracking: 'BODYWEIGHT_REPS'
  },
  {
    name: 'Plank-to-Side-Plank Core Rotation',
    description: 'Alternate cleanly from push-up plank into open side-plank T-reach for athletic rotational stability without harsh spinal flexion.',
    cues: ['Move as one connected unit from heels to shoulders'],
    categoryId: 9, primary: ['Core', 'Shoulders'], secondary: ['Chest'],
    joints: 'Compound', pattern: 'Rotation', equip: ['Bodyweight'], hasEquip: false, env: 'Home',
    diff: 5, risk: 'Low', goals: ['Performance', 'Fat Loss', 'Endurance'], bad: ['shoulder_pain'],
    met: 5.5, eid: '0664', emoji: '🧱', impact: 'zero', corePressure: false, minAge: 13, maxAge: 60,
    styles: ['yoga', 'boxer', 'athlete', 'balanced'], sexFocus: 'all', ratioM: 0, ratioF: 0, tracking: 'BODYWEIGHT_REPS'
  },
  {
    name: 'Dumbbell Romanian Deadlift (Home/Gym)',
    description: 'Hip-hinge with dumbbells sweeping close down shins to target hamstrings, glutes, and posture without intimidating barbell setup.',
    cues: ['Soft knees, push hips straight backward until stretch in hamstrings'],
    categoryId: 6, primary: ['Hamstrings', 'Glutes'], secondary: ['Back'],
    joints: 'Compound', pattern: 'Hinge', equip: ['Dumbbells'], hasEquip: true, env: 'Both',
    diff: 4, risk: 'Low', goals: ['Muscle Gain', 'Fat Loss', 'Strength'], bad: ['back_pain'],
    met: 5.5, eid: '1459', emoji: '🏋️', impact: 'zero', corePressure: false, minAge: 13, maxAge: 75,
    styles: ['balanced', 'bodybuilding', 'athlete', 'senior_wellness'], sexFocus: 'female_emphasis', ratioM: 0.28, ratioF: 0.20, tracking: 'WEIGHT_AND_REPS'
  }
];

async function cacheGif(eid) {
  if (!eid) return;
  if (!fs.existsSync(GIF_CACHE_DIR)) fs.mkdirSync(GIF_CACHE_DIR, { recursive: true });
  const filePath = path.join(GIF_CACHE_DIR, `${eid}.gif`);
  if (fs.existsSync(filePath) && fs.statSync(filePath).size > 500) return;

  try {
    const url = `https://exercisedb.p.rapidapi.com/image?exerciseId=${eid}&resolution=180&ext=.gif&rapidapi-key=${RAPID_API_KEY}`;
    const res = await fetch(url);
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 500) fs.writeFileSync(filePath, buf);
    }
  } catch (e) {
    // Non-fatal; runtime route also lazily caches
  }
}

async function run() {
  console.log('🔄 Migrating deep personalization schema & seeding pro exercise catalog...\n');

  // 1. Safe Schema Upgrades
  const ddl = [
    `ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS training_style VARCHAR(40) DEFAULT 'balanced'`,
    `ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS workout_environment VARCHAR(30) DEFAULT 'gym'`,
    `ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS session_duration_pref VARCHAR(20) DEFAULT 'standard'`,
    `ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS readiness_energy VARCHAR(20) DEFAULT 'normal'`,
    `ALTER TABLE exercises ADD COLUMN IF NOT EXISTS gif_url TEXT`,
    `ALTER TABLE exercises ADD COLUMN IF NOT EXISTS exercisedb_id VARCHAR(20)`,
    `ALTER TABLE exercises ADD COLUMN IF NOT EXISTS emoji VARCHAR(16) DEFAULT '🏋️'`,
    `ALTER TABLE exercises ADD COLUMN IF NOT EXISTS impact_level VARCHAR(20) DEFAULT 'low'`,
    `ALTER TABLE exercises ADD COLUMN IF NOT EXISTS is_high_core_pressure BOOLEAN DEFAULT FALSE`,
    `ALTER TABLE exercises ADD COLUMN IF NOT EXISTS min_age INT DEFAULT 13`,
    `ALTER TABLE exercises ADD COLUMN IF NOT EXISTS max_age INT DEFAULT 90`,
    `ALTER TABLE exercises ADD COLUMN IF NOT EXISTS sport_styles JSONB DEFAULT '["balanced"]'::jsonb`,
    `ALTER TABLE exercises ADD COLUMN IF NOT EXISTS sex_focus VARCHAR(20) DEFAULT 'all'`,
    `ALTER TABLE exercises ADD COLUMN IF NOT EXISTS weight_ratio_male FLOAT DEFAULT 0.5`,
    `ALTER TABLE exercises ADD COLUMN IF NOT EXISTS weight_ratio_female FLOAT DEFAULT 0.3`
  ];
  for (const sql of ddl) {
    await pool.query(sql);
  }
  console.log('✅ Schema columns ensured on user_profiles and exercises.');

  // 2. Ensure Boxing & Yoga categories
  await pool.query(`
    INSERT INTO exercise_categories (category_id, name, icon, description, sort_order)
    VALUES
      (13, 'Boxing & Combat', '🥊', 'Striking combos, combat footwork, and fight conditioning', 13),
      (14, 'Yoga & Mobility', '🧘', 'Flexibility flows, joint mobility, posture, and breathwork', 14)
    ON CONFLICT (category_id) DO UPDATE SET name = EXCLUDED.name, icon = EXCLUDED.icon, description = EXCLUDED.description
  `);
  // Sync serial sequence for category_id if any
  await pool.query(`SELECT setval(pg_get_serial_sequence('exercise_categories', 'category_id'), COALESCE((SELECT MAX(category_id) FROM exercise_categories), 14))`).catch(() => {});
  console.log('✅ Exercise categories 1–14 synchronized.');

  // 3. Load verified ExerciseDB catalog to attach authentic instructions
  let catalogMap = new Map();
  if (fs.existsSync(VERIFIED_CATALOG_PATH)) {
    const raw = JSON.parse(fs.readFileSync(VERIFIED_CATALOG_PATH, 'utf8'));
    raw.forEach(item => catalogMap.set(String(item.id), item));
  }

  // 4. Enrich the 58 existing exercises with verified GIFs & biomechanics ratios
  const cachedIds = new Set();
  for (const [idStr, cfg] of Object.entries(EXISTING_EXERCISE_UPDATES)) {
    const exId = parseInt(idStr, 10);
    const gifUrl = `https://v2.exercisedb.io/image/${cfg.eid}`;
    const dbItem = catalogMap.get(cfg.eid);
    const cues = dbItem?.instructions?.slice(0, 4) || [];

    await pool.query(`
      UPDATE exercises
      SET exercisedb_id = $1,
          gif_url = $2,
          emoji = $3,
          impact_level = $4,
          weight_ratio_male = $5,
          weight_ratio_female = $6,
          sport_styles = $7::jsonb,
          bad_for_conditions = $8::jsonb,
          is_high_core_pressure = $9,
          sex_focus = $10,
          coaching_cues = CASE WHEN array_length($11::text[], 1) > 0 THEN $11::text[] ELSE coaching_cues END,
          updated_at = NOW()
      WHERE exercise_id = $12
    `, [
      cfg.eid,
      gifUrl,
      cfg.emoji,
      cfg.impact,
      cfg.ratioM,
      cfg.ratioF,
      JSON.stringify(cfg.styles),
      JSON.stringify(cfg.bad || []),
      Boolean(cfg.corePressure),
      cfg.sexFocus || 'all',
      cues,
      exId
    ]);
    cachedIds.add(cfg.eid);
  }
  console.log('✅ Updated all 58 existing exercises with verified ExerciseDB GIFs & biomechanics metadata.');

  // 5. Upsert the 24 specialized multi-archetype exercises (Boxing, Yoga, Low-Impact Aerobic, Senior, Female Toning)
  for (const ex of NEW_SPECIALIZED_EXERCISES) {
    const gifUrl = `https://v2.exercisedb.io/image/${ex.eid}`;
    const dbItem = catalogMap.get(ex.eid);
    const cues = ex.cues?.length ? ex.cues : (dbItem?.instructions?.slice(0, 4) || []);

    const existing = await pool.query('SELECT exercise_id FROM exercises WHERE name = $1 LIMIT 1', [ex.name]);
    if (existing.rows.length > 0) {
      await pool.query(`
        UPDATE exercises
        SET description = $1, coaching_cues = $2, category_id = $3,
            primary_muscles = $4::jsonb, secondary_muscles = $5::jsonb,
            joints_involved = $6, movement_pattern = $7, equipment_required = $8::jsonb,
            has_equipment = $9, environment = $10, difficulty_level = $11, injury_risk = $12,
            best_for_goals = $13::jsonb, bad_for_conditions = $14::jsonb,
            base_met_value = $15, tracking_type = $16,
            exercisedb_id = $17, gif_url = $18, emoji = $19, impact_level = $20,
            is_high_core_pressure = $21, min_age = $22, max_age = $23,
            sport_styles = $24::jsonb, sex_focus = $25, weight_ratio_male = $26, weight_ratio_female = $27,
            updated_at = NOW()
        WHERE exercise_id = $28
      `, [
        ex.description, cues, ex.categoryId,
        JSON.stringify(ex.primary), JSON.stringify(ex.secondary),
        ex.joints, ex.pattern, JSON.stringify(ex.equip),
        ex.hasEquip, ex.env, ex.diff, ex.risk,
        JSON.stringify(ex.goals), JSON.stringify(ex.bad),
        ex.met, ex.tracking,
        ex.eid, gifUrl, ex.emoji, ex.impact,
        ex.corePressure, ex.minAge, ex.maxAge,
        JSON.stringify(ex.styles), ex.sexFocus, ex.ratioM, ex.ratioF,
        existing.rows[0].exercise_id
      ]);
    } else {
      await pool.query(`
        INSERT INTO exercises (
          name, description, coaching_cues, category_id,
          primary_muscles, secondary_muscles, joints_involved, movement_pattern,
          equipment_required, has_equipment, environment, difficulty_level, injury_risk,
          best_for_goals, bad_for_conditions, effectiveness_score, tracking_type,
          base_met_value, exercisedb_id, gif_url, emoji, impact_level,
          is_high_core_pressure, min_age, max_age, sport_styles, sex_focus,
          weight_ratio_male, weight_ratio_female, day_type
        ) VALUES (
          $1, $2, $3, $4,
          $5::jsonb, $6::jsonb, $7, $8,
          $9::jsonb, $10, $11, $12, $13,
          $14::jsonb, $15::jsonb, 88, $16,
          $17, $18, $19, $20, $21,
          $22, $23, $24, $25::jsonb, $26,
          $27, $28, 'personalized'
        )
      `, [
        ex.name, ex.description, cues, ex.categoryId,
        JSON.stringify(ex.primary), JSON.stringify(ex.secondary), ex.joints, ex.pattern,
        JSON.stringify(ex.equip), ex.hasEquip, ex.env, ex.diff, ex.risk,
        JSON.stringify(ex.goals), JSON.stringify(ex.bad), ex.tracking,
        ex.met, ex.eid, gifUrl, ex.emoji, ex.impact,
        ex.corePressure, ex.minAge, ex.maxAge, JSON.stringify(ex.styles), ex.sexFocus,
        ex.ratioM, ex.ratioF
      ]);
    }
    cachedIds.add(ex.eid);
  }
  console.log(`✅ Inserted/updated ${NEW_SPECIALIZED_EXERCISES.length} specialized multi-archetype exercises.`);

  // 6. Warm GIF cache on disk (in batches of 8) so the app loads GIFs at local LAN speed!
  const idList = Array.from(cachedIds);
  console.log(`📥 Pre-caching ${idList.length} verified ExerciseDB GIFs into server/uploads/gifs/...`);
  for (let i = 0; i < idList.length; i += 8) {
    await Promise.all(idList.slice(i, i + 8).map(cacheGif));
  }
  const files = fs.existsSync(GIF_CACHE_DIR) ? fs.readdirSync(GIF_CACHE_DIR).length : 0;
  console.log(`✅ Cached ${files} animated GIF files cleanly in ${GIF_CACHE_DIR}`);

  const totalRes = await pool.query('SELECT COUNT(*) FROM exercises');
  console.log(`🎉 Total exercises now in PostgreSQL: ${totalRes.rows[0].count}`);
  await pool.end();
}

run().catch(err => {
  console.error('❌ Seed error:', err);
  process.exit(1);
});
