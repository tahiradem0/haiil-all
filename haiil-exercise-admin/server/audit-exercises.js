require('dotenv').config({path: '../.env'});
const { Client } = require('pg');

async function run() {
  const client = new Client({ 
    connectionString: process.env.DATABASE_URL, 
    ssl: { rejectUnauthorized: false }
  });
  await client.connect();
  
  const res = await client.query(`
    SELECT e.name, c.name as category, e.primary_muscles, e.equipment_required, e.description
    FROM exercises e 
    LEFT JOIN exercise_categories c ON e.category_id = c.category_id 
    ORDER BY c.name, e.name
  `);
  
  // Also fetch alternatives
  const alts = await client.query(`
    SELECT e1.name as exercise, e2.name as alternative
    FROM exercise_alternatives ea
    JOIN exercises e1 ON ea.exercise_id = e1.exercise_id
    JOIN exercises e2 ON ea.alternative_id = e2.exercise_id
    ORDER BY e1.name
  `);
  
  console.log('\n=== ALL EXERCISES ===');
  for (const r of res.rows) {
    console.log(`${r.category} | ${r.name} | muscles: ${JSON.stringify(r.primary_muscles)} | equip: ${JSON.stringify(r.equipment_required)}`);
  }
  
  console.log('\n=== EXERCISE ALTERNATIVES (from admin) ===');
  for (const a of alts.rows) {
    console.log(`${a.exercise} -> ${a.alternative}`);
  }
  
  console.log(`\nTotal: ${res.rows.length} exercises, ${alts.rows.length} alternative links`);
  
  await client.end();
}

run().catch(console.error);
