require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { neonConfig } = require('@neondatabase/serverless');
const { PrismaNeon } = require('@prisma/adapter-neon');
const ws = require('ws');

neonConfig.webSocketConstructor = ws;
const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const NAME_MAPPINGS = {
  'Hammer Curls': 'Hammer Curl',
  'Incline Dumbbell Curls': 'Dumbbell Curl',
  'Barbell Bicep Curls': 'Barbell Curl',
  'Barbell Overhead Press': 'Overhead Press',
  'Push-Ups': 'Push-Up',
  'Face Pulls': 'Face Pull',
  'Dumbbell Lateral Raises': 'Lateral Raise',
  'Machine Chest Press': 'Dumbbell Bench Press', // No machine chest press in admin
  'Cable Crossover (High-to-Low)': 'Cable Chest Fly'
};

const ALT_NAME_MAPPINGS = {
  'Rope Hammer Curls': 'Hammer Curl',
  'Zottman Curls': 'Dumbbell Curl',
  'Preacher Curls': 'Preacher Curl',
  'Concentration Curls': 'Dumbbell Curl',
  'Dumbbell Bicep Curls': 'Dumbbell Curl',
  'Cable Bicep Curls': 'Cable Curl',
  'Machine Shoulder Press': 'Overhead Press',
  'Dumbbell Shoulder Press': 'Dumbbell Shoulder Press',
  'Push-Ups': 'Push-Up',
  'Dumbbell Chest Press': 'Dumbbell Bench Press',
  'Machine Chest Press': 'Dumbbell Bench Press',
  'Reverse Pec Deck Flyes': 'Reverse Pec Deck',
  'Dips (Assisted)': 'Chest Dip',
  'Dumbbell Flyes': 'Dumbbell Fly',
  'Pec Deck Fly': 'Cable Chest Fly',
  'Dumbbell Bent-Over Reverse Flyes': 'Reverse Pec Deck',
  'Machine Lateral Raises': 'Lateral Raise',
  'Incline Barbell Press': 'Incline Barbell Bench Press',
  'Incline Machine Press': 'Incline Barbell Bench Press',
  'Cable Lateral Raises': 'Cable Lateral Raise'
};

// ExerciseDB exact ID mappings for the standard names
const EXERCISEDB_IDS = {
  'Hammer Curl': '0303',
  'Dumbbell Curl': '0299',
  'Barbell Curl': '0023',
  'Overhead Press': '0431',
  'Push-Up': '0662',
  'Face Pull': '0178',
  'Lateral Raise': '0312',
  'Dumbbell Bench Press': '0289',
  'Cable Chest Fly': '0161',
  'Preacher Curl': '0577',
  'Cable Curl': '0169',
  'Dumbbell Shoulder Press': '0290',
  'Reverse Pec Deck': '0596',
  'Chest Dip': '0251',
  'Dumbbell Fly': '0306',
  'Incline Barbell Bench Press': '0047',
  'Cable Lateral Raise': '0175'
};

async function fixOldWorkouts() {
  console.log('Fetching all WorkoutExercises...');
  const exercises = await prisma.workoutExercise.findMany();
  let updatedCount = 0;

  for (const ex of exercises) {
    let newName = NAME_MAPPINGS[ex.name] || ex.name;
    let needsUpdate = false;
    let updateData = {};

    if (newName !== ex.name) {
      updateData.name = newName;
      needsUpdate = true;
    }

    // Force update GIF if we have a known good ID for this exercise
    if (EXERCISEDB_IDS[newName]) {
      const correctGif = `https://v2.exercisedb.io/image/${EXERCISEDB_IDS[newName]}`;
      if (ex.gifUrl !== correctGif) {
        updateData.gifUrl = correctGif;
        needsUpdate = true;
      }
    }

    if (needsUpdate) {
      await prisma.workoutExercise.update({
        where: { id: ex.id },
        data: updateData
      });
      console.log(`Updated EXERCISE: ${ex.name} -> ${newName}`);
      updatedCount++;
    }
  }

  console.log('\nFetching all WorkoutAlternatives...');
  const alts = await prisma.workoutAlternative.findMany();
  let altUpdatedCount = 0;

  for (const alt of alts) {
    let newName = ALT_NAME_MAPPINGS[alt.name] || NAME_MAPPINGS[alt.name] || alt.name;
    let needsUpdate = false;
    let updateData = {};

    if (newName !== alt.name) {
      updateData.name = newName;
      needsUpdate = true;
    }

    if (EXERCISEDB_IDS[newName]) {
      const correctGif = `https://v2.exercisedb.io/image/${EXERCISEDB_IDS[newName]}`;
      if (alt.gifUrl !== correctGif) {
        updateData.gifUrl = correctGif;
        needsUpdate = true;
      }
    }

    if (needsUpdate) {
      await prisma.workoutAlternative.update({
        where: { id: alt.id },
        data: updateData
      });
      console.log(`Updated ALTERNATIVE: ${alt.name} -> ${newName}`);
      altUpdatedCount++;
    }
  }

  console.log(`\nFinished! Updated ${updatedCount} exercises and ${altUpdatedCount} alternatives.`);
}

fixOldWorkouts().catch(console.error).finally(() => prisma.$disconnect());
