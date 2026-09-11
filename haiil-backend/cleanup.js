const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const members = await prisma.gymMember.findMany({ include: { bills: true } });
  
  for (const member of members) {
    const paidBills = member.bills.filter(b => b.status === 'paid' || b.status === 'Success');
    if (paidBills.length > 0) {
      paidBills.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      const latestBill = paidBills[0];
      
      const baseDate = latestBill.paidAt || latestBill.createdAt;
      const newDueDate = new Date(baseDate);
      newDueDate.setMonth(newDueDate.getMonth() + (latestBill.duration || 1));
      
      await prisma.gymMember.update({
        where: { id: member.id },
        data: { dueDate: newDueDate, status: 'active' }
      });
      
      if (newDueDate > new Date()) {
        const deleted = await prisma.memberBill.deleteMany({
          where: { memberId: member.id, status: { in: ['pending', 'Pending'] } }
        });
        if (deleted.count > 0) {
            console.log(`Deleted ${deleted.count} pending bills for ${member.name}`);
        }
      }
    }
  }
  console.log("Cleanup done.");
}
main().catch(console.error).finally(() => prisma.$disconnect());
