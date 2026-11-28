const cron = require('node-cron');
const pool = require('../db');
const NutritionEngine = require('./nutritionEngine');

let activeCronJob = null;

async function runNutritionEngine() {
  console.log('🤖 Running Automated Nutrition Engine (Multi-Day Batch) for all users...');
  const client = await pool.connect();
  try {
    // Only get users who have less than 3 days of future plans generated
    // (This query just gets all users for now, in a real production environment we would left join user_meal_plans and count future days)
    const usersRes = await client.query('SELECT user_id FROM app_users WHERE is_active = true');
    
    let successCount = 0;
    let failCount = 0;

    for (const row of usersRes.rows) {
      try {
        // Generate 14 days of plans at once for each user, preserving today's active checkmarks
        await NutritionEngine.generateMultiDayPlan(row.user_id, 14, { skipExistingToday: true });
        successCount++;
      } catch (err) {
        // If it's a rate limit error, we should ideally break the loop and try again tomorrow.
        // For now, we'll just log and continue.
        console.error(`Failed to generate multi-day plan for user ${row.user_id}:`, err.message);
        failCount++;
        if (err.message.includes('429')) {
            console.warn("API Rate Limit hit. Pausing batch generation for remaining users until tomorrow.");
            break;
        }
      }
    }
    console.log(`✅ Nutrition Engine completed: ${successCount} successful, ${failCount} failed.`);
  } catch (err) {
    console.error('❌ Failed to run Nutrition Engine:', err);
  } finally {
    client.release();
  }
}

async function startScheduler() {
  let client;
  let runTime = '18:00'; // Default
  try {
    client = await pool.connect();
    const res = await client.query("SELECT setting_value FROM system_settings WHERE setting_key = 'algorithm_run_time'");
    if (res.rows.length > 0) runTime = res.rows[0].setting_value;
  } catch (err) {
    console.warn('⚠️ Could not query system_settings for algorithm_run_time, using default 18:00:', err.message);
  } finally {
    if (client) {
      try { client.release(); } catch (_) {}
    }
  }

  try {
    const [hour, minute] = runTime.split(':');
    const cronExp = `${minute || '00'} ${hour || '18'} * * *`;
    
    if (activeCronJob) {
      activeCronJob.stop();
    }
    
    activeCronJob = cron.schedule(cronExp, () => {
      runNutritionEngine();
    }, {
      scheduled: true,
      timezone: "Africa/Addis_Ababa"
    });
    
    console.log(`⏱️ Nutrition Engine Scheduler started. Running daily at ${runTime}`);
  } catch (err) {
    console.error('Failed to schedule cron job:', err);
  }
}

module.exports = { startScheduler, runNutritionEngine };
