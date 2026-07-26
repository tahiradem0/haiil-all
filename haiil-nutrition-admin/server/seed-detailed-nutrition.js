const pool = require('./db');

function randomRange(min, max) {
    return Number((Math.random() * (max - min) + min).toFixed(2));
}

// Function to generate data based on category
function generateData(categoryName) {
    let cal, p, c, f, fib, sug, sat, trans, chol;
    let sodium, potas, calc, iron, mag, zinc, phos, vitA, vitC, vitD, vitB12, fol;
    let portionName = '1 serving', portionGrams = 100;
    
    // Default baseline
    cal = 150; p = 5; c = 15; f = 5; fib = 2; sug = 5; sat = 1; trans = 0; chol = 0;
    
    const cat = (categoryName || '').toLowerCase();
    
    if (cat.includes('meat') || cat.includes('poultry')) {
        cal = randomRange(150, 250); p = randomRange(20, 30); c = 0; f = randomRange(5, 15); fib = 0; sug = 0;
        sat = randomRange(1, 5); trans = 0; chol = randomRange(50, 100);
        sodium = randomRange(50, 100); potas = randomRange(200, 350); calc = randomRange(10, 20);
        iron = randomRange(1.5, 3.5); mag = randomRange(20, 30); zinc = randomRange(2, 5); phos = randomRange(150, 250);
        vitA = 0; vitC = 0; vitD = randomRange(10, 30); vitB12 = randomRange(1, 3); fol = randomRange(5, 15);
        portionName = '1 piece/filet'; portionGrams = 150;
    } else if (cat.includes('fish') || cat.includes('seafood')) {
        cal = randomRange(100, 200); p = randomRange(20, 25); c = 0; f = randomRange(2, 10); fib = 0; sug = 0;
        sat = randomRange(0.5, 2); trans = 0; chol = randomRange(40, 80);
        sodium = randomRange(50, 80); potas = randomRange(300, 450); calc = randomRange(10, 40);
        iron = randomRange(0.5, 1.5); mag = randomRange(25, 40); zinc = randomRange(0.5, 1.5); phos = randomRange(200, 300);
        vitA = randomRange(10, 50); vitC = 0; vitD = randomRange(100, 400); vitB12 = randomRange(2, 5); fol = randomRange(5, 15);
        portionName = '1 fillet'; portionGrams = 150;
    } else if (cat.includes('cereal') || cat.includes('grain')) {
        cal = randomRange(300, 370); p = randomRange(8, 14); c = randomRange(65, 80); f = randomRange(1, 4); fib = randomRange(3, 10); sug = randomRange(0, 2);
        sat = randomRange(0, 0.5); trans = 0; chol = 0;
        sodium = randomRange(0, 10); potas = randomRange(100, 400); calc = randomRange(20, 150);
        iron = randomRange(2, 8); mag = randomRange(100, 150); zinc = randomRange(2, 4); phos = randomRange(200, 400);
        vitA = 0; vitC = 0; vitD = 0; vitB12 = 0; fol = randomRange(20, 50);
        portionName = '1 cup cooked'; portionGrams = 200;
    } else if (cat.includes('legume') || cat.includes('pulse')) {
        cal = randomRange(300, 350); p = randomRange(20, 25); c = randomRange(55, 65); f = randomRange(1, 3); fib = randomRange(10, 15); sug = randomRange(2, 4);
        sat = randomRange(0, 0.5); trans = 0; chol = 0;
        sodium = randomRange(5, 15); potas = randomRange(800, 1200); calc = randomRange(50, 100);
        iron = randomRange(4, 7); mag = randomRange(100, 180); zinc = randomRange(2, 4); phos = randomRange(300, 500);
        vitA = 0; vitC = randomRange(0, 5); vitD = 0; vitB12 = 0; fol = randomRange(200, 400);
        portionName = '1 cup cooked'; portionGrams = 180;
    } else if (cat.includes('vegetable')) {
        cal = randomRange(15, 45); p = randomRange(1, 3); c = randomRange(3, 10); f = randomRange(0, 0.5); fib = randomRange(2, 5); sug = randomRange(1, 5);
        sat = 0; trans = 0; chol = 0;
        sodium = randomRange(5, 30); potas = randomRange(200, 400); calc = randomRange(30, 100);
        iron = randomRange(0.5, 2); mag = randomRange(10, 30); zinc = randomRange(0.2, 0.5); phos = randomRange(30, 60);
        vitA = randomRange(100, 800); vitC = randomRange(10, 80); vitD = 0; vitB12 = 0; fol = randomRange(30, 100);
        portionName = '1 cup'; portionGrams = 100;
    } else if (cat.includes('fruit')) {
        cal = randomRange(40, 90); p = randomRange(0.5, 1.5); c = randomRange(10, 22); f = randomRange(0, 0.5); fib = randomRange(1.5, 4); sug = randomRange(8, 15);
        sat = 0; trans = 0; chol = 0;
        sodium = randomRange(0, 5); potas = randomRange(150, 300); calc = randomRange(10, 30);
        iron = randomRange(0.1, 0.5); mag = randomRange(5, 15); zinc = randomRange(0.1, 0.3); phos = randomRange(10, 20);
        vitA = randomRange(5, 50); vitC = randomRange(5, 60); vitD = 0; vitB12 = 0; fol = randomRange(10, 30);
        portionName = '1 medium piece'; portionGrams = 150;
    } else if (cat.includes('root') || cat.includes('tuber')) {
        cal = randomRange(70, 120); p = randomRange(1, 2); c = randomRange(16, 28); f = randomRange(0, 0.3); fib = randomRange(2, 4); sug = randomRange(1, 6);
        sat = 0; trans = 0; chol = 0;
        sodium = randomRange(5, 20); potas = randomRange(300, 500); calc = randomRange(15, 35);
        iron = randomRange(0.5, 1.5); mag = randomRange(20, 30); zinc = randomRange(0.2, 0.5); phos = randomRange(40, 60);
        vitA = randomRange(0, 200); vitC = randomRange(10, 30); vitD = 0; vitB12 = 0; fol = randomRange(15, 30);
        portionName = '1 medium tuber'; portionGrams = 150;
    } else if (cat.includes('dairy') || cat.includes('egg')) {
        cal = randomRange(60, 150); p = randomRange(3, 13); c = randomRange(1, 5); f = randomRange(3, 10); fib = 0; sug = randomRange(1, 5);
        sat = randomRange(1.5, 6); trans = 0; chol = randomRange(10, 200);
        sodium = randomRange(40, 150); potas = randomRange(100, 150); calc = randomRange(100, 300);
        iron = randomRange(0, 1); mag = randomRange(10, 20); zinc = randomRange(0.5, 1.5); phos = randomRange(80, 200);
        vitA = randomRange(30, 100); vitC = 0; vitD = randomRange(20, 50); vitB12 = randomRange(0.5, 1.5); fol = randomRange(5, 20);
        portionName = '1 cup / 1 large egg'; portionGrams = 240;
    } else if (cat.includes('oil') || cat.includes('seed') || cat.includes('nut')) {
        cal = randomRange(500, 700); p = randomRange(10, 25); c = randomRange(10, 30); f = randomRange(45, 75); fib = randomRange(5, 15); sug = randomRange(2, 6);
        if (cat.includes('oil')) { p = 0; c = 0; f = 100; fib = 0; sug = 0; cal = 900; portionGrams = 15; portionName = '1 tablespoon'; }
        sat = randomRange(5, 15); trans = 0; chol = 0;
        sodium = randomRange(0, 5); potas = randomRange(500, 800); calc = randomRange(50, 200);
        iron = randomRange(3, 7); mag = randomRange(150, 300); zinc = randomRange(3, 6); phos = randomRange(400, 600);
        vitA = 0; vitC = 0; vitD = 0; vitB12 = 0; fol = randomRange(50, 150);
        if (!cat.includes('oil')) { portionName = '1 handful (1 oz)'; portionGrams = 30; }
    } else if (cat.includes('spice') || cat.includes('herb')) {
        cal = randomRange(250, 350); p = randomRange(10, 15); c = randomRange(50, 60); f = randomRange(5, 10); fib = randomRange(20, 40); sug = randomRange(1, 3);
        sat = randomRange(0, 2); trans = 0; chol = 0;
        sodium = randomRange(10, 50); potas = randomRange(1000, 1500); calc = randomRange(500, 1000);
        iron = randomRange(10, 40); mag = randomRange(200, 400); zinc = randomRange(4, 7); phos = randomRange(200, 300);
        vitA = randomRange(100, 500); vitC = randomRange(10, 40); vitD = 0; vitB12 = 0; fol = randomRange(10, 50);
        portionName = '1 teaspoon'; portionGrams = 2;
    } else if (cat.includes('prepared') || cat.includes('international') || cat.includes('dish')) {
        cal = randomRange(150, 250); p = randomRange(5, 15); c = randomRange(15, 30); f = randomRange(5, 15); fib = randomRange(2, 5); sug = randomRange(1, 5);
        sat = randomRange(1, 5); trans = randomRange(0, 0.2); chol = randomRange(5, 30);
        sodium = randomRange(300, 600); potas = randomRange(150, 300); calc = randomRange(30, 80);
        iron = randomRange(1, 3); mag = randomRange(15, 30); zinc = randomRange(0.5, 2); phos = randomRange(100, 200);
        vitA = randomRange(20, 100); vitC = randomRange(5, 20); vitD = randomRange(0, 5); vitB12 = randomRange(0, 1); fol = randomRange(20, 50);
        portionName = '1 serving'; portionGrams = 250;
    } else if (cat.includes('beverage')) {
        cal = randomRange(20, 60); p = randomRange(0, 1); c = randomRange(5, 15); f = 0; fib = randomRange(0, 1); sug = randomRange(5, 12);
        sat = 0; trans = 0; chol = 0;
        sodium = randomRange(0, 10); potas = randomRange(20, 100); calc = randomRange(5, 20);
        iron = randomRange(0, 0.5); mag = randomRange(2, 10); zinc = 0; phos = randomRange(5, 15);
        vitA = 0; vitC = randomRange(0, 10); vitD = 0; vitB12 = 0; fol = 0;
        portionName = '1 cup'; portionGrams = 240;
    }

    // AI Scores & Quality
    const isHighProtein = p > 15;
    const isLowCal = cal < 100;
    const isHighFiber = fib > 4;
    const isHighSugar = sug > 10;
    const isHighFat = f > 20;

    const fatLoss = Math.min(0.95, Math.max(0.1, isLowCal ? 0.8 : 0.6) + (isHighProtein ? 0.1 : 0) - (isHighSugar ? 0.2 : 0) - (cal > 400 ? 0.4 : 0));
    const muscleGain = Math.min(0.95, Math.max(0.1, isHighProtein ? 0.9 : 0.5) - (isHighSugar ? 0.1 : 0));
    const endurance = Math.min(0.95, Math.max(0.1, c > 30 ? 0.9 : 0.5) + (isHighFiber ? 0.1 : 0));
    const heartHealth = Math.min(0.95, Math.max(0.1, 0.7 + (isHighFiber ? 0.2 : 0) - (isHighSugar ? 0.3 : 0) - (sat > 5 ? 0.3 : 0) + (potas > 300 ? 0.1 : 0)));
    const diabetes = Math.min(0.95, Math.max(0.1, 0.8 - (isHighSugar ? 0.6 : 0) + (isHighFiber ? 0.2 : 0) - (c > 50 ? 0.3 : 0)));

    const gi = c < 5 ? 0 : (isHighFiber ? 45 : (isHighSugar ? 75 : 55));
    const gl = Math.round((gi * c) / 100);
    const satiety = Math.min(0.95, Math.max(0.1, 0.4 + (p > 10 ? 0.2 : 0) + (fib > 3 ? 0.2 : 0) + (f > 5 ? 0.1 : 0) - (isHighSugar ? 0.2 : 0)));
    const inflammation = Number((-0.1 - (fib > 5 ? 0.3 : 0) - (vitC > 20 ? 0.2 : 0) + (isHighSugar ? 0.4 : 0) + (sat > 5 ? 0.3 : 0)).toFixed(2));
    const nutrientDensity = Math.min(0.95, Math.max(0.1, 0.3 + (vitA > 100 ? 0.1 : 0) + (vitC > 20 ? 0.1 : 0) + (iron > 2 ? 0.1 : 0) + (calc > 50 ? 0.1 : 0) + (fib > 3 ? 0.2 : 0)));

    return {
        macros: [cal, p, c, f, fib, sug, sat, trans, chol],
        micros: [sodium, potas, calc, iron, mag, zinc, phos, vitA, vitC, vitD, vitB12, fol],
        scores: [fatLoss.toFixed(2), muscleGain.toFixed(2), endurance.toFixed(2), heartHealth.toFixed(2), diabetes.toFixed(2)],
        quality: [gi, gl, satiety.toFixed(2), Math.min(1, Math.max(-1, inflammation)), nutrientDensity.toFixed(2)],
        portion: [portionName, portionGrams]
    };
}

async function seedDetailed() {
    console.log('🔄 Starting detailed nutrition seeding...');
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        await client.query('DELETE FROM food_macronutrients');
        await client.query('DELETE FROM food_micronutrients');
        await client.query('DELETE FROM food_goal_scores');
        await client.query('DELETE FROM food_quality_metrics');
        await client.query('DELETE FROM food_portions');

        const { rows } = await client.query(`
            SELECT f.food_id, f.name, c.name as category_name
            FROM foods f
            LEFT JOIN food_categories c ON f.category_id = c.category_id
        `);

        console.log(`Found ${rows.length} foods. Generating data...`);

        for (const food of rows) {
            const data = generateData(food.category_name);
            const id = food.food_id;

            await client.query(`
                INSERT INTO food_macronutrients (food_id, calories_kcal, protein_g, carbs_g, fat_g, fiber_g, sugar_g, saturated_fat_g, trans_fat_g, cholesterol_mg)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            `, [id, ...data.macros]);

            await client.query(`
                INSERT INTO food_micronutrients (food_id, sodium_mg, potassium_mg, calcium_mg, iron_mg, magnesium_mg, zinc_mg, phosphorus_mg, vitamin_a_mcg, vitamin_c_mg, vitamin_d_iu, vitamin_b12_mcg, folate_mcg)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
            `, [id, ...data.micros]);

            await client.query(`
                INSERT INTO food_goal_scores (food_id, fat_loss_score, muscle_gain_score, endurance_score, heart_health_score, diabetes_score)
                VALUES ($1, $2, $3, $4, $5, $6)
            `, [id, ...data.scores]);

            await client.query(`
                INSERT INTO food_quality_metrics (food_id, glycemic_index, glycemic_load, satiety_score, inflammation_score, nutrient_density_score)
                VALUES ($1, $2, $3, $4, $5, $6)
            `, [id, ...data.quality]);

            await client.query(`
                INSERT INTO food_portions (food_id, portion_name, grams_equivalent, is_default)
                VALUES ($1, $2, $3, true)
            `, [id, data.portion[0], data.portion[1]]);
        }
        
        await client.query('COMMIT');
        console.log('✅ Detailed nutrition seeding complete!');
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('❌ Error during seeding:', err);
    } finally {
        client.release();
        pool.end();
    }
}

seedDetailed();
