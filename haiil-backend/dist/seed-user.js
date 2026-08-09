"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    const userId = 'c979b185-e1f6-417c-95d6-97f756c8d8b6';
    let user = await prisma.app_users.findUnique({ where: { user_id: userId } });
    if (!user) {
        user = await prisma.app_users.create({
            data: {
                user_id: userId,
                email: 'test_user_ai@example.com',
                name: 'Test AI User',
                password_hash: 'dummy_hash',
            }
        });
        console.log('Created app_user:', user.user_id);
    }
    let profile = await prisma.user_profiles.findUnique({ where: { user_id: userId } });
    if (!profile) {
        profile = await prisma.user_profiles.create({
            data: {
                user_id: userId,
                age: 30,
                height_cm: 180,
                weight_kg: 80,
                goal: 'muscle_gain',
                fitness_level: 5,
            }
        });
        console.log('Created user_profile for:', profile.user_id);
    }
    else {
        console.log('User profile already exists for:', profile.user_id);
    }
}
main()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
//# sourceMappingURL=seed-user.js.map