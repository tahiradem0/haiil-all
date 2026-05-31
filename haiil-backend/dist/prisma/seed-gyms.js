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
const dotenv = __importStar(require("dotenv"));
dotenv.config();
const pool = new pg_1.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new adapter_pg_1.PrismaPg(pool);
const prisma = new client_1.PrismaClient({ adapter });
async function main() {
    console.log('Seeding sample gym data...');
    const gymCount = 10;
    for (let i = 0; i < gymCount; i++) {
        const membersCount = faker_1.faker.number.int({ min: 30, max: 50 });
        const equipmentCount = faker_1.faker.number.int({ min: 10, max: 25 });
        const gym = await prisma.gymAdmin.create({
            data: {
                gymName: `${faker_1.faker.company.name()} Fitness`,
                email: faker_1.faker.internet.email(),
                phone: faker_1.faker.phone.number(),
                address: faker_1.faker.location.streetAddress(),
                password: faker_1.faker.internet.password(),
                hasPaid: true,
                createdAt: faker_1.faker.date.past({ years: 1 }),
                members: {
                    create: Array.from({ length: membersCount }).map(() => ({
                        name: faker_1.faker.person.fullName(),
                        email: faker_1.faker.internet.email(),
                        phone: `+251 9${faker_1.faker.string.numeric(8)}`,
                        status: faker_1.faker.helpers.arrayElement(['active', 'active', 'active', 'inactive']),
                        plan: faker_1.faker.helpers.arrayElement(['Basic', 'Premium', 'Annual']),
                        planDuration: faker_1.faker.helpers.arrayElement([1, 3, 6, 12]),
                        joinDate: faker_1.faker.date.past({ years: 1 }),
                    }))
                },
                equipments: {
                    create: Array.from({ length: equipmentCount }).map(() => ({
                        name: faker_1.faker.commerce.productName(),
                        category: faker_1.faker.helpers.arrayElement(['Cardio', 'Strength', 'Free Weights', 'Accessories']),
                        status: faker_1.faker.helpers.arrayElement(['active', 'active', 'maintenance', 'broken']),
                        lastMaintained: faker_1.faker.date.recent({ days: 60 }),
                    }))
                },
                transactions: {
                    create: Array.from({ length: faker_1.faker.number.int({ min: 3, max: 12 }) }).map(() => ({
                        amount: faker_1.faker.number.int({ min: 5000, max: 15000 }),
                        currency: 'ETB',
                        type: 'subscription',
                        status: 'completed',
                        createdAt: faker_1.faker.date.recent({ days: 180 }),
                    }))
                }
            }
        });
        console.log(`Seeded gym: ${gym.gymName} with ${membersCount} members.`);
    }
    console.log('Seeding complete!');
}
main()
    .catch((e) => {
    console.error(e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
//# sourceMappingURL=seed-gyms.js.map