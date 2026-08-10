import 'dotenv/config';
import { PrismaService } from './src/prisma.service';
import { ExerciseDbService } from './src/modules/workout-ai/exercise-db.service';

async function run() {
  const prisma = new PrismaService();
  const dbService = new ExerciseDbService();
  
  const exercises = await prisma.workoutExercise.findMany({
    where: { gifUrl: '' }
  });
  
  console.log(`Found ${exercises.length} exercises missing GIFs.`);
  
  for (const ex of exercises) {
    const resolved = await dbService.resolveExercise(ex.name, ex.muscleGroup);
    if (resolved?.gifUrl) {
      await prisma.workoutExercise.update({
        where: { id: ex.id },
        data: { gifUrl: resolved.gifUrl }
      });
      console.log(`Updated ${ex.name} -> ${resolved.gifUrl}`);
    }
  }
  
  // Now fix Alternatives
  const alternatives = await prisma.workoutAlternative.findMany({
    where: { gifUrl: '' },
    include: { workoutExercise: true }
  });
  
  console.log(`Found ${alternatives.length} alternatives missing GIFs.`);
  
  for (const alt of alternatives) {
    const resolved = await dbService.resolveExercise(alt.name, alt.workoutExercise.muscleGroup);
    if (resolved?.gifUrl) {
      await prisma.workoutAlternative.update({
        where: { id: alt.id },
        data: { gifUrl: resolved.gifUrl }
      });
      console.log(`Updated Alternative ${alt.name} -> ${resolved.gifUrl}`);
    }
  }
  
  console.log('Done!');
}

run();
