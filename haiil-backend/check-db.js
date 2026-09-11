require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
  const members = await prisma.gymMember.findMany({include: {bills: true}});
  console.log(JSON.stringify(members, null, 2));
}

check().catch(console.error).finally(() => prisma.$disconnect());
