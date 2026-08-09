"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const faker_1 = require("@faker-js/faker");
const pg_1 = require("pg");
const adapter_pg_1 = require("@prisma/adapter-pg");
const bcrypt = __importStar(require("bcryptjs"));
const dotenv = __importStar(require("dotenv"));
dotenv.config();
const pool = new pg_1.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new adapter_pg_1.PrismaPg(pool);
const prisma = new client_1.PrismaClient({ adapter });
const goodMachines = [
    { name: 'Smith Machine', category: 'Strength' },
    { name: 'Leg Press Machine', category: 'Strength' },
    { name: 'Cable Crossover', category: 'Strength' },
    { name: 'Lat Pulldown Machine', category: 'Strength' },
    { name: 'Treadmill', category: 'Cardio' },
    { name: 'Rowing Machine', category: 'Cardio' },
    { name: 'Stair Climber', category: 'Cardio' },
    { name: 'Elliptical Trainer', category: 'Cardio' },
    { name: 'Squat Rack', category: 'Free Weights' },
    { name: 'Bench Press', category: 'Free Weights' },
    { name: 'Dumbbell Set (5-100 lbs)', category: 'Free Weights' },
    { name: 'Kettlebell Set', category: 'Free Weights' },
    { name: 'Pec Deck Machine', category: 'Strength' },
    { name: 'Seated Leg Curl', category: 'Strength' },
    { name: 'Assault Bike', category: 'Cardio' },
];
const gymConfigs = [
    {
        name: 'Titan Fitness Center',
        email: 'gym1@test.com',
        password: 'password123',
        membersCount: 30,
    },
    {
        name: 'Apex Performance Gym',
        email: 'gym2@test.com',
        password: 'password123',
        membersCount: 70,
    },
    {
        name: 'Iron Forge Barbell',
        email: 'gym3@test.com',
        password: 'password123',
        membersCount: 24,
    }
];
async function main() {
    console.log('Starting custom database seed...');
    for (const config of gymConfigs) {
        const equipments = goodMachines.map(machine => ({
            name: machine.name,
            category: machine.category,
            status: 'active',
            lastMaintained: faker_1.faker.date.recent({ days: 30 }),
        }));
        const hashedPassword = await bcrypt.hash(config.password, 10);
        const gym = await prisma.gymAdmin.create({
            data: {
                gymName: config.name,
                email: config.email,
                phone: faker_1.faker.phone.number(),
                address: faker_1.faker.location.streetAddress(),
                password: hashedPassword,
                hasPaid: true,
                maxCapacity: faker_1.faker.number.int({ min: 100, max: 500 }),
                openingTime: '05:00',
                closingTime: '23:00',
                createdAt: faker_1.faker.date.past({ years: 1 }),
                members: {
                    create: Array.from({ length: config.membersCount }).map(() => ({
                        name: faker_1.faker.person.fullName(),
                        email: faker_1.faker.internet.email(),
                        phone: `+251 9${faker_1.faker.string.numeric(8)}`,
                        status: 'active',
                        plan: faker_1.faker.helpers.arrayElement(['Basic', 'Premium', 'Pro']),
                        planDuration: faker_1.faker.helpers.arrayElement([1, 3, 6, 12]),
                        joinDate: faker_1.faker.date.past({ years: 1 }),
                    }))
                },
                equipments: {
                    create: equipments
                },
                transactions: {
                    create: Array.from({ length: 5 }).map(() => ({
                        amount: faker_1.faker.number.int({ min: 5000, max: 15000 }),
                        currency: 'ETB',
                        type: 'subscription',
                        status: 'completed',
                        createdAt: faker_1.faker.date.recent({ days: 90 }),
                    }))
                }
            }
        });
        console.log(`✅ Seeded Gym: ${gym.gymName}`);
        console.log(`   - Email: ${gym.email}`);
        console.log(`   - Password: ${config.password}`);
        console.log(`   - Members: ${config.membersCount}`);
        console.log(`   - Machines: ${equipments.length}`);
    }
    console.log('Custom seeding completed successfully!');
}
main()
    .catch((e) => {
    console.error(e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
//# sourceMappingURL=seed-custom.js.map