"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function run() {
    const txs = await prisma.gymTransaction.findMany();
    console.log("Found transactions:", JSON.stringify(txs, null, 2));
}
run()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
//# sourceMappingURL=check-tx.js.map