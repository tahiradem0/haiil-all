const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({ 
  datasources: { db: { url: 'postgresql://postgres:123@localhost:5432/haiil_db?schema=public' } } 
});

async function run() {
  const logs = await prisma.rewardLog.findMany({
    include: {
      user: true,
      gym: true,
      rule: true
    }
  });
  console.log('Total logs:', logs.length);
  
  if (logs.length > 0) {
    console.dir(logs, { depth: null });
  }
}

run().catch(console.error).finally(() => prisma.$disconnect());
