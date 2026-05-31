const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const admin = await prisma.gymAdmin.findUnique({
    where: { email: 'ademt014@gmail.com' }
  });
  console.log('Admin:', admin);
  
  if (admin) {
    try {
      const updated = await prisma.gymAdmin.update({
        where: { id: admin.id },
        data: { hasPaid: true }
      });
      console.log('Updated:', updated);
    } catch (e) {
      console.error('Error updating:', e);
    }
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
