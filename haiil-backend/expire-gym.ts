import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function run() {
  const gym = await prisma.gymAdmin.findFirst();
  if (!gym) {
    console.log("No gym found");
    return;
  }

  const twoMonthsAgo = new Date();
  twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);

  await prisma.gymAdmin.update({
    where: { id: gym.id },
    data: { subscriptionPaidAt: twoMonthsAgo }
  });

  console.log(`Updated gym '${gym.gymName}' subscriptionPaidAt to ${twoMonthsAgo.toISOString()}`);
}

run()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
