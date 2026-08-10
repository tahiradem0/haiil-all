require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { Client } = require('pg');

const RAPIDAPI_KEY = '6bc4e9f762msh532657643967326p1097b5jsnd5a4249324aa';
const BASE_URL = 'https://exercisedb.p.rapidapi.com';

async function fetchExercisesByBodyPart(bodyPart) {
  const res = await fetch(`${BASE_URL}/exercises/bodyPart/${encodeURIComponent(bodyPart)}?limit=200`, {
    headers: { 'x-rapidapi-key': RAPIDAPI_KEY, 'x-rapidapi-host': 'exercisedb.p.rapidapi.com' }
  });
  if (!res.ok) return [];
  return res.json();
}

// Map admin category names to ExerciseDB bodyPart values
const categoryToBodyPart = {
  'Chest': 'chest',
  'Back': 'back',
  'Shoulders': 'shoulders',
  'Legs': 'upper legs',
  'Biceps': 'upper arms',
  'Triceps': 'upper arms',
  'Arms': 'upper arms',
  'Abs': 'waist',
  'Core': 'waist',
  'Calves': 'lower legs',
  'Forearms': 'lower arms',
  'Glutes': 'upper legs',
  'Cardio': 'cardio',
};

// Manual overrides for exercises that ExerciseDB names differently
const MANUAL_OVERRIDES = {
  'Overhead Press': '0431',                 // lever seated shoulder press
  'Dumbbell Shoulder Press': '0290',        // dumbbell bench seated press
  'Arnold Press': '0287',                   // dumbbell arnold press v. 2
  'Barbell Bench Press': '0025',            // barbell bench press
  'Incline Barbell Bench Press': '0047',    // barbell incline bench press
  'Incline Dumbbell Press': '0310',         // dumbbell incline bench press
  'Dumbbell Bench Press': '0289',           // dumbbell bench press
  'Push-Up': '0662',                        // push-up
  'Barbell Back Squat': '0043',             // barbell full squat
  'Romanian Deadlift': '0085',              // barbell stiff leg deadlift
  'Barbell Deadlift': '0032',              // barbell deadlift
  'Barbell Bent-Over Row': '0027',          // barbell bent over row
  'Pull-Up': '0651',                        // pull-up
  'Lat Pulldown': '0450',                   // cable lat pulldown
  'Barbell Curl': '0023',                   // barbell curl
  'Dumbbell Curl': '0299',                  // dumbbell curl
  'Hammer Curl': '0303',                    // dumbbell hammer curl
  'Preacher Curl': '0577',                  // dumbbell preacher curl (or barbell)
  'Cable Curl': '0169',                     // cable curl
  'Tricep Pushdown': '0241',               // cable pushdown
  'Skull Crusher': '0038',                 // barbell lying triceps extension skull crusher
  'Overhead Tricep Extension': '0318',      // dumbbell one arm triceps extension
  'Close-Grip Bench Press': '0030',         // barbell close-grip bench press
  'Diamond Push-Up': '3287',               // diamond push-up
  'Lateral Raise': '0312',                 // dumbbell lateral raise
  'Front Raise': '0300',                   // dumbbell front raise
  'Cable Lateral Raise': '0175',           // cable lateral raise
  'Reverse Pec Deck': '0596',             // lever reverse fly
  'Face Pull': '0178',                    // cable rear delt fly (close match)
  'Dumbbell Fly': '0306',                 // dumbbell fly
  'Cable Chest Fly': '0161',              // cable cross-over
  'Chest Dip': '0251',                    // chest dip
  'Seated Cable Row': '0861',              // cable seated row
  'Dumbbell Single-Arm Row': '0292',       // dumbbell bent over row
  'T-Bar Row': '0586',                    // lever t-bar row
  'Leg Press': '0573',                    // sled leg press
  'Leg Extension': '0585',                // lever leg extension
  'Leg Curl': '0583',                     // lever lying leg curl
  'Bulgarian Split Squat': '3214',        // dumbbell single leg squat
  'Goblet Squat': '0291',                // dumbbell goblet squat
  'Walking Lunges': '0334',               // dumbbell lunge
  'Hip Thrust': '1511',                   // barbell hip thrust
  'Glute Bridge': '3297',                // glute bridge
  'Cable Kickback': '0504',               // cable hip extension (close)
  'Sumo Deadlift': '0108',               // barbell sumo deadlift
  'Standing Calf Raise': '1373',           // smith machine calf raise
  'Seated Calf Raise': '0556',            // lever seated calf raise
  'Donkey Calf Raise': '1253',            // sled calf press on leg press
  'Plank': '0266',                        // front plank
  'Hanging Leg Raise': '0393',             // hanging leg raise
  'Russian Twist': '2315',                // russian twist
  'Cable Crunch': '0147',                 // cable crunch
  'Ab Rollout': '0001',                   // ab wheel rollout (3 kneeling)
  'Treadmill Running': '3665',            // run
  'Rowing Machine': '3362',               // rowing machine
  'Battle Ropes': '2131',                 // battle rope
  'Wrist Curl': '0120',                   // barbell wrist curl
  'Reverse Wrist Curl': '0118',           // barbell reverse wrist curl
};

async function run() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });
  await client.connect();

  const exercises = await client.query(`
    SELECT e.exercise_id, e.name, c.name as category
    FROM exercises e
    LEFT JOIN exercise_categories c ON e.category_id = c.category_id
  `);

  console.log(`Found ${exercises.rows.length} exercises to map.\n`);

  let updated = 0;
  let failed = 0;

  for (const ex of exercises.rows) {
    // Check manual override first
    if (MANUAL_OVERRIDES[ex.name]) {
      const id = MANUAL_OVERRIDES[ex.name];
      await client.query('UPDATE exercises SET exercisedb_id = $1 WHERE exercise_id = $2', [id, ex.exercise_id]);
      console.log(`✅ ${ex.name} -> ${id} (manual override)`);
      updated++;
      continue;
    }

    // Try API lookup
    const bodyPart = categoryToBodyPart[ex.category] || 'chest';
    try {
      const apiExercises = await fetchExercisesByBodyPart(bodyPart);
      const normalizedName = ex.name.toLowerCase();
      
      let match = apiExercises.find(e => e.name.toLowerCase() === normalizedName);
      if (!match) match = apiExercises.find(e => e.name.toLowerCase().includes(normalizedName) || normalizedName.includes(e.name.toLowerCase()));
      
      if (match) {
        await client.query('UPDATE exercises SET exercisedb_id = $1 WHERE exercise_id = $2', [match.id, ex.exercise_id]);
        console.log(`✅ ${ex.name} -> ${match.id} (API match: ${match.name})`);
        updated++;
      } else {
        console.log(`❌ ${ex.name} — no API match found for bodyPart=${bodyPart}`);
        failed++;
      }
    } catch (err) {
      console.log(`❌ ${ex.name} — API error: ${err.message}`);
      failed++;
    }
  }

  console.log(`\nDone! Updated: ${updated}, Failed: ${failed}`);
  await client.end();
}

run().catch(console.error);
