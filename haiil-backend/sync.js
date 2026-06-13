const { PrismaClient } = require('@prisma/client');
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');

async function run() {
  const pool = new Pool({ connectionString: 'postgresql://postgres:123@localhost:5432/haiil_db?schema=public' });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    const activeRules = await prisma.gamificationRule.findMany({ where: { status: 'Active' } });
    const profiles = await prisma.user_profiles.findMany();
    
    let created = 0;
    for (const profile of profiles) {
      if (!profile.streak) continue;
      
      for (const rule of activeRules) {
        if (profile.streak >= rule.targetDays) {
          const member = await prisma.gymMember.findFirst({ where: { appUserId: profile.user_id }});
          if (member) {
             const exists = await prisma.rewardLog.findFirst({ where: { userId: profile.user_id, ruleId: rule.id }});
             if (!exists) {
               await prisma.rewardLog.create({
                 data: {
                   userId: profile.user_id,
                   gymId: member.gymId,
                   ruleId: rule.id
                 }
               });
               created++;
             }
          }
        }
      }
    }
    console.log('Created ' + created + ' missing logs');

    const logs = await prisma.rewardLog.findMany({
      include: {
        gym: true,
        rule: true
      }
    });
    console.log('Total logs:', logs.length);
    if (logs.length > 0) {
      console.log(logs[0]);
    }
  } catch (err) {
    console.error(err);
  } finally {
    await prisma.$disconnect();
  }
}

run();
