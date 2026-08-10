require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { neonConfig } = require('@neondatabase/serverless');
const { PrismaNeon } = require('@prisma/adapter-neon');
const ws = require('ws');
neonConfig.webSocketConstructor = ws;
const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function run() {
  const media = await prisma.$queryRaw`SELECT e.name, m.media_url FROM exercise_media m JOIN exercises e ON m.exercise_id = e.exercise_id WHERE m.media_type = 'image'`;
  console.log('Found media:', media);
  let count = 0;
  for (const m of media) {
    const res = await prisma.workoutExercise.updateMany({
      where: { name: m.name },
      data: { gifUrl: m.media_url }
    });
    const alts = await prisma.workoutAlternative.updateMany({
      where: { name: m.name },
      data: { gifUrl: m.media_url }
    });
    count += res.count + alts.count;
  }
  console.log('Updated ' + count + ' records with Cloudinary URLs');
}
run().finally(() => prisma.$disconnect());
