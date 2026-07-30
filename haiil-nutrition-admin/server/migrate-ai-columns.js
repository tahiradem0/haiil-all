const pool = require('./db');
async function run() {
    try {
        await pool.query(`ALTER TABLE user_meal_plans ADD COLUMN IF NOT EXISTS ai_chef_notes TEXT`);
        await pool.query(`ALTER TABLE user_meal_plans ADD COLUMN IF NOT EXISTS ai_optimization_status VARCHAR(20) DEFAULT 'math_only'`);
        console.log("Migration successful");
    } catch(e) {
        console.error(e);
    } finally {
        pool.end();
    }
}
run();
