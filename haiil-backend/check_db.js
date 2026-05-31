const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function main() {
  const client = await pool.connect();
  try {
    // Get the first gym as fallback
    const resGyms = await client.query('SELECT "gymName" FROM "GymAdmin" ORDER BY "createdAt" ASC LIMIT 1');
    const fallbackGym = resGyms.rows[0] ? resGyms.rows[0].gymName : 'Default Gym';

    // Update profiles that have null gym_name
    const res = await client.query(`
      UPDATE user_profiles 
      SET gym_name = $1 
      WHERE gym_name IS NULL
    `, [fallbackGym]);

    console.log(`Updated ${res.rowCount} profiles with fallback gym: ${fallbackGym}`);

    const resProfiles = await client.query('SELECT user_id, gym_name FROM user_profiles');
    console.log('Current Profiles:', resProfiles.rows);
  } finally {
    client.release();
    pool.end();
  }
}

main().catch(console.error);
