require('dotenv/config');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const pCount = await prisma.gymProgram.count();
  console.log('Programs count in LIVE DB:', pCount);
  
  if (pCount > 0) {
    const progs = await prisma.gymProgram.findMany({ include: { gym: true } });
    console.dir(progs.map(p => ({id: p.id, name: p.name, gymId: p.gymId})), { depth: null });
  } else {
    console.log("No GymPrograms found in the database. The user must create them in the GymAdmin panel (once it's implemented) or via seed script.");
  }
}
main().catch(console.error).finally(() => prisma.$disconnect());
