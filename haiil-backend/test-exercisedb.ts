import { ExerciseDbService } from './src/modules/workout-ai/exercise-db.service';

async function run() {
  const res = await fetch(`https://exercisedb.p.rapidapi.com/exercises/bodyPart/shoulders?limit=1`, {
    headers: {
      'x-rapidapi-key': '6bc4e9f762msh532657643967326p1097b5jsnd5a4249324aa',
      'x-rapidapi-host': 'exercisedb.p.rapidapi.com'
    }
  });
  console.log(await res.json());
}

run();
