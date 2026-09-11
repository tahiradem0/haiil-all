import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const members = await prisma.gymMember.findMany({ include: { bills: true } });
  
  for (const member of members) {
    const paidBills = member.bills.filter(b => b.status === 'paid' || b.status === 'Success');
    if (paidBills.length > 0) {
      // Sort to get the latest paid bill
      paidBills.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      const latestBill = paidBills[0];
      
      // Calculate due date based on latest bill
      const baseDate = latestBill.paidAt || latestBill.createdAt;
      const newDueDate = new Date(baseDate);
      newDueDate.setMonth(newDueDate.getMonth() + (latestBill.duration || 1));
      
      // Update the member's due date
      await prisma.gymMember.update({
        where: { id: member.id },
        data: { dueDate: newDueDate, status: 'active' }
      });
      
      // If the new due date is in the future, delete any pending bills
      if (newDueDate > new Date()) {
        await prisma.memberBill.deleteMany({
          where: { memberId: member.id, status: { in: ['pending', 'Pending'] } }
        });
      }
    }
  }
  console.log("Cleanup done.");
}
main().catch(console.error).finally(() => prisma.$disconnect());
