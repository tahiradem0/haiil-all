const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  await prisma.marketProduct.updateMany({
    data: { stock: 100 }
  });
  console.log("Restocked all products to 100!");
}

main().catch(console.error).finally(() => prisma.$disconnect());
