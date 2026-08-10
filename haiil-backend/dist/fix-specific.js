"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const prisma_service_1 = require("./src/prisma.service");
async function run() {
    const prisma = new prisma_service_1.PrismaService();
    await prisma.workoutAlternative.updateMany({
        where: { name: { contains: 'Dumbbell Shoulder Press' } },
        data: { gifUrl: 'https://v2.exercisedb.io/image/0290' }
    });
    await prisma.workoutAlternative.updateMany({
        where: { name: { contains: 'Machine Shoulder Press' } },
        data: { gifUrl: 'https://v2.exercisedb.io/image/0585' }
    });
    console.log('Fixed specific alternatives in DB!');
}
run();
//# sourceMappingURL=fix-specific.js.map