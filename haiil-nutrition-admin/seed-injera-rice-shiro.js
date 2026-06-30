const pool = require('./server/db');

async function seed() {
    console.log('Seeding Injera, Rice, Shiro...');

    // Injera
    const injeraResult = await pool.query(`
        INSERT INTO foods (name, scientific_name, food_culture, food_type, in_season_months)
        VALUES ('Injera', 'Tef', 'ethiopian', 'cooked', ARRAY[1,2,3,4,5,6,7,8,9,10,11,12]::INT[])
        RETURNING food_id
    `);
    const injeraId = injeraResult.rows[0].food_id;
    await pool.query(`INSERT INTO food_macronutrients (food_id, calories_kcal, protein_g, carbs_g, fat_g, fiber_g) VALUES ($1, 150, 4.2, 33.6, 0.6, 2.5)`, [injeraId]);
    await pool.query(`INSERT INTO food_portions (food_id, portion_name, grams_equivalent, is_default) VALUES ($1, '1 medium roll', 150, true)`, [injeraId]);
    await pool.query(`INSERT INTO food_macro_index (food_id, calorie_density) VALUES ($1, 1.0)`, [injeraId]); // Calorie density per gram = 1.0

    // Rice
    const riceResult = await pool.query(`
        INSERT INTO foods (name, food_culture, food_type, in_season_months)
        VALUES ('Rice (Cooked)', 'global', 'cooked', ARRAY[1,2,3,4,5,6,7,8,9,10,11,12]::INT[])
        RETURNING food_id
    `);
    const riceId = riceResult.rows[0].food_id;
    await pool.query(`INSERT INTO food_macronutrients (food_id, calories_kcal, protein_g, carbs_g, fat_g, fiber_g) VALUES ($1, 130, 2.7, 28, 0.3, 0.4)`, [riceId]);
    await pool.query(`INSERT INTO food_portions (food_id, portion_name, grams_equivalent, is_default) VALUES ($1, '1 cup', 158, true)`, [riceId]);
    await pool.query(`INSERT INTO food_macro_index (food_id, calorie_density) VALUES ($1, 1.3)`, [riceId]);

    // Shiro
    const shiroResult = await pool.query(`
        INSERT INTO foods (name, food_culture, food_type, in_season_months)
        VALUES ('Shiro Wot', 'ethiopian', 'cooked', ARRAY[1,2,3,4,5,6,7,8,9,10,11,12]::INT[])
        RETURNING food_id
    `);
    const shiroId = shiroResult.rows[0].food_id;
    await pool.query(`INSERT INTO food_macronutrients (food_id, calories_kcal, protein_g, carbs_g, fat_g, fiber_g) VALUES ($1, 110, 6, 12, 5, 4)`, [shiroId]);
    await pool.query(`INSERT INTO food_portions (food_id, portion_name, grams_equivalent, is_default) VALUES ($1, '1 plate', 200, true)`, [shiroId]);
    await pool.query(`INSERT INTO food_portions (food_id, portion_name, grams_equivalent, is_default) VALUES ($1, '1 ladle', 50, false)`, [shiroId]);
    await pool.query(`INSERT INTO food_macro_index (food_id, calorie_density) VALUES ($1, 0.55)`, [shiroId]);

    console.log('Seeding complete!');
    pool.end();
}

seed().catch(console.error);
