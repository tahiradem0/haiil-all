import 'dotenv/config';
import { PrismaService } from './src/prisma.service';

async function run() {
  const prisma = new PrismaService();
  
  await prisma.workoutAlternative.updateMany({
    where: { name: { contains: 'Machine Shoulder Press' } },
    data: { gifUrl: 'https://v2.exercisedb.io/image/0091' } // Fallback to barbell seated press which is a shoulder press
  });
  
  console.log('Fixed Machine Shoulder Press in DB!');
}

run();
