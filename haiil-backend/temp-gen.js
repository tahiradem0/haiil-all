const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function run() {
  const user = await prisma.app_users.findFirst({
    where: { 
      OR: [
        { first_name: { contains: 'hamza', mode: 'insensitive' } },
        { phone: { contains: 'hamza', mode: 'insensitive' } },
        { email: { contains: 'hamza', mode: 'insensitive' } }
      ]
    }
  });
  
  if (!user) {
    console.log("User not found!");
    return;
  }
  console.log("Found user:", user.first_name, user.last_name, "ID:", user.user_id);
  
  const res = await fetch("http://localhost:4002/nutrition/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId: user.user_id })
  });
  
  console.log(await res.text());
}
run();
