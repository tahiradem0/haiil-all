import { PrismaClient } from '@prisma/client';
import { faker } from '@faker-js/faker';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcryptjs';
import * as dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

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
    // Generate realistic equipment based on the goodMachines list
    const equipments = goodMachines.map(machine => ({
      name: machine.name,
      category: machine.category,
      status: 'active',
      lastMaintained: faker.date.recent({ days: 30 }),
    }));

    const hashedPassword = await bcrypt.hash(config.password, 10);
    const gym = await prisma.gymAdmin.create({
      data: {
        gymName: config.name,
        email: config.email,
        phone: faker.phone.number(),
        address: faker.location.streetAddress(),
        password: hashedPassword,
        hasPaid: true,
        maxCapacity: faker.number.int({ min: 100, max: 500 }),
        openingTime: '05:00',
        closingTime: '23:00',
        createdAt: faker.date.past({ years: 1 }),
        
        // Members
        members: {
          create: Array.from({ length: config.membersCount }).map(() => ({
            name: faker.person.fullName(),
            email: faker.internet.email(),
            phone: `+251 9${faker.string.numeric(8)}`,
            status: 'active',
            plan: faker.helpers.arrayElement(['Basic', 'Premium', 'Pro']),
            planDuration: faker.helpers.arrayElement([1, 3, 6, 12]),
            joinDate: faker.date.past({ years: 1 }),
          }))
        },

        // Equipments
        equipments: {
          create: equipments
        },

        // Transactions
        transactions: {
          create: Array.from({ length: 5 }).map(() => ({
            amount: faker.number.int({ min: 5000, max: 15000 }),
            currency: 'ETB',
            type: 'subscription',
            status: 'completed',
            createdAt: faker.date.recent({ days: 90 }),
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
