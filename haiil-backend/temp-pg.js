const { Client } = require('pg');
require('dotenv').config();

const client = new Client({
  connectionString: process.env.DATABASE_URL
});

async function run() {
  await client.connect();
  const res = await client.query("SELECT * FROM app_users;");
  const users = res.rows.filter(u => JSON.stringify(u).toLowerCase().includes('hamza'));
  
  if (users.length === 0) {
    console.log("User not found!");
    return;
  }
  
  for (const user of users) {
    console.log("Found user:", user);
    const apiRes = await fetch("http://localhost:4002/nutrition/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: user.user_id })
    });
    console.log(await apiRes.text());
  }
  
  await client.end();
}

run();
