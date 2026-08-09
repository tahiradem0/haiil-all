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
const dotenv = __importStar(require("dotenv"));
dotenv.config();
const client_1 = require("@prisma/client");
const pg_1 = require("pg");
const adapter_pg_1 = require("@prisma/adapter-pg");
const pool = new pg_1.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new adapter_pg_1.PrismaPg(pool);
const prisma = new client_1.PrismaClient({ adapter });
async function main() {
    const email = 'tahiradem.1997@gmail.com';
    console.log(`Deleting all data related to ${email}...`);
    const members = await prisma.gymMember.findMany({ where: { email } });
    console.log(`Found ${members.length} GymMember record(s).`);
    for (const m of members) {
        const bills = await prisma.memberBill.deleteMany({ where: { memberId: m.id } });
        console.log(`  Deleted ${bills.count} bill(s) for member ${m.id}`);
    }
    const deletedMembers = await prisma.gymMember.deleteMany({ where: { email } });
    console.log(`Deleted ${deletedMembers.count} GymMember record(s).`);
    const appUser = await prisma.app_users.findFirst({ where: { email } });
    if (appUser) {
        await prisma.attendance_logs.deleteMany({ where: { user_id: appUser.user_id } });
        await prisma.daily_nutrition_logs.deleteMany({ where: { user_id: appUser.user_id } });
        await prisma.workout_logs.deleteMany({ where: { user_id: appUser.user_id } });
        await prisma.user_feedback.deleteMany({ where: { user_id: appUser.user_id } });
        try {
            await prisma.user_ai_plans.deleteMany({ where: { user_id: appUser.user_id } });
        }
        catch (_) { }
        try {
            await prisma.user_profiles.deleteMany({ where: { user_id: appUser.user_id } });
        }
        catch (_) { }
        await prisma.memberBill.deleteMany({ where: { appUserId: appUser.user_id } });
        await prisma.gymMember.deleteMany({ where: { appUserId: appUser.user_id } });
        await prisma.app_users.delete({ where: { user_id: appUser.user_id } });
        console.log(`Deleted app_users record: ${appUser.user_id}`);
    }
    else {
        console.log('No app_users record found.');
    }
    console.log('Cleanup complete!');
}
main()
    .catch((e) => {
    console.error('Error:', e.message);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
});
//# sourceMappingURL=delete-user.js.map