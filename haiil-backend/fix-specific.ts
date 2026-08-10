import 'dotenv/config';
import { PrismaService } from './src/prisma.service';

async function run() {
  const prisma = new PrismaService();
  
  // Dumbbell Shoulder Press
  await prisma.workoutAlternative.updateMany({
    where: { name: { contains: 'Dumbbell Shoulder Press' } },
    data: { gifUrl: 'https://v2.exercisedb.io/image/0290' } // 0290 is dumbbell bench seated press
  });
  
  // Machine Shoulder Press
  await prisma.workoutAlternative.updateMany({
    where: { name: { contains: 'Machine Shoulder Press' } },
    data: { gifUrl: 'https://v2.exercisedb.io/image/0585' } // 0585 is lever seated shoulder press (machine)
  });
  
  console.log('Fixed specific alternatives in DB!');
}

run();
