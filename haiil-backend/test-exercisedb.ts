import { ExerciseDbService } from './src/modules/workout-ai/exercise-db.service';

async function run() {
  const res = await fetch(`https://exercisedb.p.rapidapi.com/exercises/bodyPart/shoulders?limit=1`, {
    headers: {
      'x-rapidapi-key': process.env.RAPIDAPI_KEY || '',
      'x-rapidapi-host': 'exercisedb.p.rapidapi.com'
    }
  });
  console.log(await res.json());
}

run();
