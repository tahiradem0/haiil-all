const pool = require('./db');

async function migrateEngine() {
  console.log('🔄 Running Nutrition Engine database migrations...\n');

  const queries = [
    `CREATE TABLE IF NOT EXISTS system_settings (
      setting_key VARCHAR(50) PRIMARY KEY,
      setting_value TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS users (
      user_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(100) NOT NULL,
      email VARCHAR(150) UNIQUE NOT NULL,
      gym_name VARCHAR(100),
      created_at TIMESTAMP DEFAULT NOW()
    )`,

    `CREATE TABLE IF NOT EXISTS user_health_profiles (
      profile_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID REFERENCES users(user_id) ON DELETE CASCADE,
      age INT NOT NULL,
      gender VARCHAR(10) CHECK (gender IN ('male', 'female', 'other')),
      weight_kg FLOAT NOT NULL,
      height_cm FLOAT NOT NULL,
      fitness_level INT CHECK (fitness_level BETWEEN 1 AND 10),
      goal VARCHAR(20) CHECK (goal IN ('fat_loss', 'muscle_gain', 'maintenance')),
      dietary_preference VARCHAR(20) CHECK (dietary_preference IN ('balanced', 'keto', 'high_protein', 'vegan', 'vegetarian')),
      allergies TEXT[],
      disliked_foods TEXT[],
      updated_at TIMESTAMP DEFAULT NOW()
    )`,

    `CREATE TABLE IF NOT EXISTS user_meal_plans (
      plan_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID REFERENCES users(user_id) ON DELETE CASCADE,
      target_date DATE NOT NULL,
      total_calories INT,
      total_protein_g INT,
      total_carbs_g INT,
      total_fat_g INT,
      created_at TIMESTAMP DEFAULT NOW()
    )`,

    `CREATE TABLE IF NOT EXISTS user_meal_plan_items (
      item_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      plan_id UUID REFERENCES user_meal_plans(plan_id) ON DELETE CASCADE,
      meal_type VARCHAR(20) CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack1', 'snack2')),
      food_id UUID REFERENCES foods(food_id) ON DELETE CASCADE,
      quantity INT DEFAULT 1,
      serving_size_g INT,
      calories INT,
      protein_g INT,
      carbs_g INT,
      fat_g INT
    )`
  ];

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const q of queries) {
      await client.query(q);
      console.log(`✅ Executed: ${q.split('(')[0].trim()}`);
    }
    
    // Seed initial setting if not exists
    await client.query(`
      INSERT INTO system_settings (setting_key, setting_value) 
      VALUES ('algorithm_run_time', '18:00')
      ON CONFLICT (setting_key) DO NOTHING
    `);

    // Seed test user for Iron Fitness
    const userRes = await client.query(`
      INSERT INTO users (name, email, gym_name) 
      VALUES ('Tahir Adem', 'tahir@ironfitness.com', 'Iron Fitness')
      ON CONFLICT (email) DO UPDATE SET gym_name = 'Iron Fitness'
      RETURNING user_id
    `);
    
    const userId = userRes.rows[0].user_id;

    // Insert health profile for test user
    await client.query(`
      INSERT INTO user_health_profiles (user_id, age, gender, weight_kg, height_cm, fitness_level, goal, dietary_preference, allergies, disliked_foods)
      VALUES ($1, 28, 'male', 80.5, 178, 7, 'muscle_gain', 'high_protein', ARRAY['Peanuts']::text[], ARRAY['Pork']::text[])
    `, [userId]);

    await client.query('COMMIT');
    console.log('\n🎉 Migration & Seeding completed successfully!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('\n❌ Migration failed:', err);
  } finally {
    client.release();
    process.exit(0);
  }
}

migrateEngine();
