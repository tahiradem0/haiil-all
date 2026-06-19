require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const gyms = await prisma.gymAdmin.findMany({ select: { id: true, gymName: true } });
  console.log('Available Gyms:', gyms);
  
  if (gyms.length > 0) {
    const gym = gyms[0]; // let's just update the first one or the one matching 'Iron'
    const targetGym = gyms.find(g => g.gymName.includes('Iron')) || gym;
    
    const paidAt = new Date();
    paidAt.setMonth(paidAt.getMonth() - 1);
    paidAt.setDate(paidAt.getDate() + 2);

    await prisma.gymAdmin.update({
      where: { id: targetGym.id },
      data: { subscriptionPaidAt: paidAt }
    });
    console.log(`Updated ${targetGym.gymName} subscriptionPaidAt to:`, paidAt);
  }
}

main().finally(() => prisma.$disconnect());
