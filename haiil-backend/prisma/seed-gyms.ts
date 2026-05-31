import { PrismaClient } from '@prisma/client';
import { faker } from '@faker-js/faker';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import * as dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Seeding sample gym data...');

  const gymCount = 10;
  for (let i = 0; i < gymCount; i++) {
    const membersCount = faker.number.int({ min: 30, max: 50 });
    const equipmentCount = faker.number.int({ min: 10, max: 25 });
    
    // Create Gym
    const gym = await prisma.gymAdmin.create({
      data: {
        gymName: `${faker.company.name()} Fitness`,
        email: faker.internet.email(),
        phone: faker.phone.number(),
        address: faker.location.streetAddress(),
        password: faker.internet.password(),
        hasPaid: true, // Sample gyms have paid
        createdAt: faker.date.past({ years: 1 }),
        
        // Create Members
        members: {
          create: Array.from({ length: membersCount }).map(() => ({
            name: faker.person.fullName(),
            email: faker.internet.email(),
            phone: `+251 9${faker.string.numeric(8)}`,
            status: faker.helpers.arrayElement(['active', 'active', 'active', 'inactive']),
            plan: faker.helpers.arrayElement(['Basic', 'Premium', 'Annual']),
            planDuration: faker.helpers.arrayElement([1, 3, 6, 12]),
            joinDate: faker.date.past({ years: 1 }),
          }))
        },

        // Create Equipment
        equipments: {
          create: Array.from({ length: equipmentCount }).map(() => ({
            name: faker.commerce.productName(),
            category: faker.helpers.arrayElement(['Cardio', 'Strength', 'Free Weights', 'Accessories']),
            status: faker.helpers.arrayElement(['active', 'active', 'maintenance', 'broken']),
            lastMaintained: faker.date.recent({ days: 60 }),
          }))
        },

        // Create Transactions
        transactions: {
          create: Array.from({ length: faker.number.int({ min: 3, max: 12 }) }).map(() => ({
            amount: faker.number.int({ min: 5000, max: 15000 }),
            currency: 'ETB',
            type: 'subscription',
            status: 'completed',
            createdAt: faker.date.recent({ days: 180 }),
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
