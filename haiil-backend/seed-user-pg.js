const { Client } = require('pg');

async function main() {
  const connectionString = "postgresql://neondb_owner:npg_YwtDRrP1iZG5@ep-late-unit-aidfhg4g.c-4.us-east-1.aws.neon.tech/neondb?sslmode=require";
  const client = new Client({ connectionString });
  
  try {
    await client.connect();
    
    const userId = 'c979b185-e1f6-417c-95d6-97f756c8d8b6';
    
    // Ensure app_user exists
    await client.query(`
      INSERT INTO app_users (user_id, email, password_hash, name)
      VALUES ($1, 'test_user_ai@example.com', 'dummy_hash', 'Test AI User')
      ON CONFLICT (user_id) DO NOTHING;
    `, [userId]);
    
    console.log('User created or exists');
    
    // Ensure user_profile exists
    await client.query(`
      INSERT INTO user_profiles (user_id, age, height_cm, weight_kg, goal, fitness_level)
      VALUES ($1, 30, 180, 80, 'muscle_gain', 5)
      ON CONFLICT (user_id) DO NOTHING;
    `, [userId]);
    
    console.log('Profile created or exists');
    
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await client.end();
  }
}

main();
