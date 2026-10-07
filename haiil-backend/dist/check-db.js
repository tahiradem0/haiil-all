"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    const pCount = await prisma.gymProgram.count();
    console.log('Programs count:', pCount);
    if (pCount === 0) {
        console.log('Creating a dummy program...');
        const gym = await prisma.gymAdmin.findFirst();
        if (!gym) {
            console.log('No gym found!');
            return;
        }
        let trainer = await prisma.gymTrainer.findFirst({ where: { gymId: gym.id } });
        if (!trainer) {
            trainer = await prisma.gymTrainer.create({
                data: {
                    gymId: gym.id,
                    name: 'Jane Doe',
                    phone: '+251911223344',
                    bio: 'Expert trainer',
                    password: 'password123',
                    specializations: ['Yoga', 'HIIT']
                }
            });
        }
        const program = await prisma.gymProgram.create({
            data: {
                gymId: gym.id,
                trainerId: trainer.id,
                name: 'Morning HIIT',
                description: 'High intensity interval training.',
                type: 'group_class',
                difficulty: 'intermediate',
                maxParticipants: 20,
                schedule: { days: ['Mon', 'Wed', 'Fri'], startTime: '08:00 AM', endTime: '09:00 AM' },
                status: 'active'
            }
        });
        console.log('Created program:', program);
    }
    else {
        const progs = await prisma.gymProgram.findMany({ include: { trainer: true } });
        console.dir(progs, { depth: null });
    }
}
main().catch(console.error).finally(() => prisma.$disconnect());
//# sourceMappingURL=check-db.js.map