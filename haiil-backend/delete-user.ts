import * as dotenv from 'dotenv';
dotenv.config();

import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const email = 'tahiradem.1997@gmail.com';
  console.log(`Deleting all data related to ${email}...`);

  // 1. Find GymMember records by email
  const members = await prisma.gymMember.findMany({ where: { email } });
  console.log(`Found ${members.length} GymMember record(s).`);

  // 2. Delete associated MemberBill records
  for (const m of members) {
    const bills = await prisma.memberBill.deleteMany({ where: { memberId: m.id } });
    console.log(`  Deleted ${bills.count} bill(s) for member ${m.id}`);
  }

  // 3. Delete GymMember records
  const deletedMembers = await prisma.gymMember.deleteMany({ where: { email } });
  console.log(`Deleted ${deletedMembers.count} GymMember record(s).`);

  // 4. Find and delete app_users record
  const appUser = await prisma.app_users.findFirst({ where: { email } });
  if (appUser) {
    await prisma.attendance_logs.deleteMany({ where: { user_id: appUser.user_id } });
    await prisma.daily_nutrition_logs.deleteMany({ where: { user_id: appUser.user_id } });
    await prisma.workout_logs.deleteMany({ where: { user_id: appUser.user_id } });
    await prisma.user_feedback.deleteMany({ where: { user_id: appUser.user_id } });
    try { await prisma.user_ai_plans.deleteMany({ where: { user_id: appUser.user_id } }); } catch(_) {}
    try { await prisma.user_profiles.deleteMany({ where: { user_id: appUser.user_id } }); } catch(_) {}
    await prisma.memberBill.deleteMany({ where: { appUserId: appUser.user_id } });
    await prisma.gymMember.deleteMany({ where: { appUserId: appUser.user_id } });

    await prisma.app_users.delete({ where: { user_id: appUser.user_id } });
    console.log(`Deleted app_users record: ${appUser.user_id}`);
  } else {
    console.log('No app_users record found.');
  }

  console.log('Cleanup complete!');
}

main()
  .catch((e: any) => {
    console.error('Error:', e.message);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
