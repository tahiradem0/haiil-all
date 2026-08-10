require('dotenv').config({path: '../.env'});
const { Client } = require('pg');

async function run() {
  const client = new Client({ 
    connectionString: process.env.DATABASE_URL, 
    ssl: { rejectUnauthorized: false }
  });
  await client.connect();
  
  const res = await client.query(`
    SELECT we.name, we."muscleGroup", we."gifUrl", wa.name as alt_name, wa."gifUrl" as alt_gif
    FROM "WorkoutExercise" we 
    LEFT JOIN "WorkoutAlternative" wa ON wa."workoutExerciseId" = we.id
    ORDER BY we.name
  `);
  
  console.log('\n=== CURRENT WORKOUT EXERCISES IN DB ===');
  for (const r of res.rows) {
    const gifId = r.gifUrl ? r.gifUrl.match(/image\/(\d+)/)?.[1] || 'BAD_FORMAT' : 'EMPTY';
    const altGifId = r.alt_gif ? r.alt_gif.match(/image\/(\d+)/)?.[1] || 'BAD_FORMAT' : 'EMPTY';
    console.log(`${r.name} (${r.muscleGroup}) gifId=${gifId} | alt=${r.alt_name||'none'} altGifId=${altGifId}`);
  }
  
  // Check for exercises that don't exist in admin DB
  const adminExercises = await client.query('SELECT name FROM exercises');
  const adminNames = new Set(adminExercises.rows.map(r => r.name.toLowerCase()));
  
  const workoutExercises = await client.query('SELECT DISTINCT name FROM "WorkoutExercise"');
  const workoutAlts = await client.query('SELECT DISTINCT name FROM "WorkoutAlternative"');
  
  console.log('\n=== EXERCISES IN WORKOUTS NOT IN ADMIN DB ===');
  for (const r of workoutExercises.rows) {
    if (!adminNames.has(r.name.toLowerCase())) {
      console.log(`MISSING: ${r.name}`);
    }
  }
  
  console.log('\n=== ALTERNATIVES IN WORKOUTS NOT IN ADMIN DB ===');
  for (const r of workoutAlts.rows) {
    if (!adminNames.has(r.name.toLowerCase())) {
      console.log(`MISSING ALT: ${r.name}`);
    }
  }
  
  await client.end();
}

run().catch(console.error);
