const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function linkUsers() {
  const members = await prisma.gymMember.findMany({
    where: { appUserId: null }
  });

  for (const member of members) {
    const appUser = await prisma.app_users.findFirst({
      where: {
        OR: [
          { phone: member.phone },
          ...(member.email ? [{ email: member.email }] : [])
        ]
      }
    });

    if (appUser) {
      await prisma.gymMember.update({
        where: { id: member.id },
        data: { appUserId: appUser.user_id }
      });
      console.log(`Linked member ${member.name} to app_user ${appUser.name}`);
    }
  }
}

linkUsers()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
