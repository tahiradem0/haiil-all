const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function run() {
  const gym = await prisma.gymAdmin.findFirst({
    include: { transactions: true }
  });
  console.log(JSON.stringify(gym.transactions, null, 2));
}

run()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
