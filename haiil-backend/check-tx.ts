import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function run() {
  const txs = await prisma.gymTransaction.findMany();
  console.log("Found transactions:", JSON.stringify(txs, null, 2));
}

run()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
