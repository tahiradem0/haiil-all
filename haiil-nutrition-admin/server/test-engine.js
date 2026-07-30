require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const pool = require('./db');
const NutritionEngine = require('./services/nutritionEngine');

async function test() {
  const client = await pool.connect();
  try {
    const res = await client.query("SELECT user_id FROM users WHERE gym_name = 'Iron Fitness' LIMIT 1");
    if (res.rows.length === 0) throw new Error('Test user not found');
    
    const userId = res.rows[0].user_id;
    console.log('Testing engine for User ID:', userId);
    
    const result = await NutritionEngine.generateDailyPlan(userId);
    console.log('Success!', JSON.stringify(result, null, 2));
    
  } catch(err) {
    console.error(err);
  } finally {
    client.release();
    process.exit(0);
  }
}

test();
