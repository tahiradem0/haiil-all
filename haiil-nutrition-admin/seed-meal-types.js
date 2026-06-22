const pool = require('./server/db');

async function seed() {
    const types = [
        'Breakfast',
        'Morning Snack',
        'Lunch',
        'Afternoon Snack',
        'Dinner',
        'Evening Snack',
        'Pre-Workout',
        'Post-Workout'
    ];

    for (const name of types) {
        await pool.query(
            `INSERT INTO meal_types (name) VALUES ($1) ON CONFLICT (name) DO NOTHING`,
            [name]
        );
    }

    const res = await pool.query('SELECT * FROM meal_types ORDER BY name');
    console.log('Meal types seeded:', res.rows);
    pool.end();
}

seed().catch(e => { console.error(e); pool.end(); });
