const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const members = await prisma.gymMember.findMany({ include: { appUser: true } });
  console.log(JSON.stringify(members.map(m => ({ 
    name: m.name, 
    phone: m.phone, 
    appUserId: m.appUserId, 
    hasAppUser: !!m.appUser 
  })), null, 2));
}
main().catch(console.error).finally(() => prisma.$disconnect());
