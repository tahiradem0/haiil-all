"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const prisma_service_1 = require("./src/prisma.service");
async function run() {
    const prisma = new prisma_service_1.PrismaService();
    await prisma.workoutAlternative.updateMany({
        where: { name: { contains: 'Machine Shoulder Press' } },
        data: { gifUrl: 'https://v2.exercisedb.io/image/0091' }
    });
    console.log('Fixed Machine Shoulder Press in DB!');
}
run();
//# sourceMappingURL=fix-machine-shoulder.js.map