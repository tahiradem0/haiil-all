const cron = require('node-cron');
const pool = require('../db');
const NutritionEngine = require('./nutritionEngine');
const NutritionBridge = require('./nutritionBridge');

let activeCronJob = null;

// Matches algorithm routes: legacy local planner is opt-in only.
const ALLOW_LEGACY_FALLBACK = process.env.ALLOW_LEGACY_NUTRITION_FALLBACK === 'true';

async function runNutritionEngine() {
  console.log('Running Automated Nutrition Engine (authoritative backend batch) for all users...');
  const client = await pool.connect();
  try {
    const usersRes = await client.query('SELECT user_id FROM app_users WHERE is_active = true');

    let successCount = 0;
    let failCount = 0;
    let fallbackCount = 0;
    let backendUnreachable = false;

    for (const row of usersRes.rows) {
      try {
        if (!backendUnreachable) {
          try {
            await NutritionBridge.generatePlan(row.user_id, null);
            successCount++;
            continue;
          } catch (bridged) {
            if (bridged.backendRejected) {
              console.error(`Backend rejected plan for ${row.user_id}: ${bridged.message}`);
              failCount++;
              continue;
            }
            // Deployment blocks admin -> backend access.
            backendUnreachable = true;
            if (!ALLOW_LEGACY_FALLBACK) {
              console.error(
                `Authoritative backend unreachable (${NutritionBridge.BACKEND_URL}); ` +
                  'skipping remaining users (legacy fallback is disabled).',
              );
              failCount++;
              break;
            }
            console.warn(
              `Authoritative backend unreachable (${NutritionBridge.BACKEND_URL}); ` +
                'remaining users use the flagged legacy local fallback engine.',
            );
          }
        }
        await NutritionEngine.generateMultiDayPlan(row.user_id, 14, { skipExistingToday: true });
        fallbackCount++;
        successCount++;
      } catch (err) {
        console.error(`Failed to generate plan for user ${row.user_id}:`, err.message);
        failCount++;
        if (err.message && err.message.includes('429')) {
          console.warn('API rate limit hit. Pausing batch generation.');
          break;
        }
      }
    }
    console.log(
      `Nutrition Engine completed: ${successCount} successful ` +
        `(${fallbackCount} local_fallback), ${failCount} failed.`,
    );
  } catch (err) {
    console.error('Failed to run Nutrition Engine:', err);
  } finally {
    client.release();
  }
}

async function startScheduler() {
  let client;
  let runTime = '18:00';
  try {
    client = await pool.connect();
    const res = await client.query(
      "SELECT setting_value FROM system_settings WHERE setting_key = 'algorithm_run_time'",
    );
    if (res.rows.length > 0) runTime = res.rows[0].setting_value;
  } catch (err) {
    console.warn('Could not query system_settings for algorithm_run_time, using default 18:00:', err.message);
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

    activeCronJob = cron.schedule(
      cronExp,
      () => {
        runNutritionEngine();
      },
      {
        scheduled: true,
        timezone: 'Africa/Addis_Ababa',
      },
    );

    console.log(`Nutrition Engine Scheduler started. Running daily at ${runTime}`);
  } catch (err) {
    console.error('Failed to schedule cron job:', err);
  }
}

module.exports = { startScheduler, runNutritionEngine };
