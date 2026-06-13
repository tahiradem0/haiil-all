const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const activeRules = await prisma.gamificationRule.findMany({ where: { status: 'Active' } });
  const profiles = await prisma.user_profiles.findMany();
  
  let created = 0;
  for (const profile of profiles) {
    if (!profile.streak) continue;
    
    for (const rule of activeRules) {
      if (profile.streak >= rule.targetDays) {
        // user met the rule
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
}

main().catch(console.error).finally(() => prisma.$disconnect());
