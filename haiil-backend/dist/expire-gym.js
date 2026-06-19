"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function run() {
    const gym = await prisma.gymAdmin.findFirst();
    if (!gym) {
        console.log("No gym found");
        return;
    }
    const twoMonthsAgo = new Date();
    twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);
    await prisma.gymAdmin.update({
        where: { id: gym.id },
        data: { subscriptionPaidAt: twoMonthsAgo }
    });
    console.log(`Updated gym '${gym.gymName}' subscriptionPaidAt to ${twoMonthsAgo.toISOString()}`);
}
run()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
//# sourceMappingURL=expire-gym.js.map