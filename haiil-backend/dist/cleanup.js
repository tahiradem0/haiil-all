"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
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
                await prisma.memberBill.deleteMany({
                    where: { memberId: member.id, status: { in: ['pending', 'Pending'] } }
                });
            }
        }
    }
    console.log("Cleanup done.");
}
main().catch(console.error).finally(() => prisma.$disconnect());
//# sourceMappingURL=cleanup.js.map