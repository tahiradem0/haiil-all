const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function run() {
  // Find the gym
  const gym = await prisma.gymAdmin.findFirst();
  if (!gym) {
    console.log("No gym found");
    return;
  }

  // Set the payment date to 2 months ago
  // This means the "nextPayment" (+1 month) will be 1 month ago, which is expired.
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
