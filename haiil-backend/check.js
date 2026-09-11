const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const members = await prisma.gymMember.findMany();
  for (const m of members) {
    console.log(m.name, m.dueDate, m.status);
  }
}
main().finally(()=>prisma.$disconnect());
