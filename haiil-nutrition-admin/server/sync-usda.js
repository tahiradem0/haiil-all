require('dotenv').config({ path: __dirname + '/.env' });
const pool = require('./db');
const https = require('https');

const USDA_API_KEY = process.env.USDA_API_KEY;

if (!USDA_API_KEY) {
    console.error('ERROR: Missing USDA_API_KEY in .env file.');
    console.error('Please get a key from https://fdc.nal.usda.gov/api-key-signup.html');
    process.exit(1);
}

// Helper to make HTTPS requests
function fetchJson(url) {
    return new Promise((resolve, reject) => {
        https.get(url, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                if (res.statusCode >= 200 && res.statusCode < 300) {
                    try {
                        resolve(JSON.parse(data));
                    } catch (e) {
                        reject(new Error('Invalid JSON response'));
                    }
                } else {
                    reject(new Error(`HTTP ${res.statusCode}: ${data}`));
                }
            });
        }).on('error', reject);
    });
}

// Helper to delay execution (rate limiting)
const delay = ms => new Promise(res => setTimeout(res, ms));

async function searchUSDA(query) {
    const encoded = encodeURIComponent(query);
    // Search for Foundation and SR Legacy foods (pure ingredients, not branded garbage)
    const url = `https://api.nal.usda.gov/fdc/v1/foods/search?query=${encoded}&dataType=Foundation,SR%20Legacy&pageSize=5&api_key=${USDA_API_KEY}`;
    return fetchJson(url);
}

async function getFoodDetails(fdcId) {
    const url = `https://api.nal.usda.gov/fdc/v1/food/${fdcId}?api_key=${USDA_API_KEY}`;
    return fetchJson(url);
}

async function syncFoods() {
    const client = await pool.connect();
    try {
        console.log('Fetching foods from our database...');
        const res = await client.query('SELECT food_id, name, scientific_name FROM foods WHERE is_recipe = false ORDER BY food_id ASC');
        const foods = res.rows;

        console.log(`Found ${foods.length} raw ingredients to sync.`);

        let successCount = 0;
        let failCount = 0;

        for (let i = 0; i < foods.length; i++) {
            const food = foods[i];
            console.log(`\n[${i+1}/${foods.length}] Syncing: ${food.name}...`);
            
            try {
                // Search for the food
                // Try scientific name first if available, otherwise just use the name
                const searchQuery = food.scientific_name ? `${food.scientific_name.split(' ')[0]} ${food.name.split(' ')[0]}` : food.name.split(' - ')[0].replace(/[^a-zA-Z ]/g, '');
                
                let searchRes = await searchUSDA(searchQuery);
                
                if (!searchRes.foods || searchRes.foods.length === 0) {
                    console.log(`   -> No USDA matches found for "${searchQuery}". Trying basic name...`);
                    searchRes = await searchUSDA(food.name.split(' ')[0]);
                    if (!searchRes.foods || searchRes.foods.length === 0) {
                        console.log(`   -> Still no matches. Skipping.`);
                        failCount++;
                        continue;
                    }
                }

                // Get the top match
                const topMatch = searchRes.foods[0];
                console.log(`   -> USDA Match: ${topMatch.description} (FDC ID: ${topMatch.fdcId})`);

                // Fetch detailed nutrients
                const details = await getFoodDetails(topMatch.fdcId);

                // Map USDA nutrients to our schema
                const n = {};
                for (const nut of details.foodNutrients) {
                    if (nut.nutrient) {
                        n[nut.nutrient.id] = nut.amount || 0;
                    }
                }

                // Update Macros
                await client.query(`
                    INSERT INTO food_macronutrients 
                    (food_id, calories_kcal, protein_g, carbs_g, fat_g, fiber_g, sugar_g, saturated_fat_g, trans_fat_g, cholesterol_mg)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                    ON CONFLICT (food_id) DO UPDATE SET
                    calories_kcal=$2, protein_g=$3, carbs_g=$4, fat_g=$5, fiber_g=$6, sugar_g=$7, saturated_fat_g=$8, trans_fat_g=$9, cholesterol_mg=$10
                `, [
                    food.food_id,
                    n[1008] || 0, // Energy
                    n[1003] || 0, // Protein
                    n[1005] || 0, // Carbs
                    n[1004] || 0, // Fat
                    n[1079] || 0, // Fiber
                    n[2000] || 0, // Sugars
                    n[1258] || 0, // Saturated Fat
                    n[1257] || 0, // Trans Fat
                    n[1253] || 0  // Cholesterol
                ]);

                // Update Micros
                await client.query(`
                    INSERT INTO food_micronutrients 
                    (food_id, sodium_mg, potassium_mg, calcium_mg, iron_mg, magnesium_mg, zinc_mg, phosphorus_mg, vitamin_a_mcg, vitamin_c_mg, vitamin_d_iu, vitamin_b12_mcg, folate_mcg)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
                    ON CONFLICT (food_id) DO UPDATE SET
                    sodium_mg=$2, potassium_mg=$3, calcium_mg=$4, iron_mg=$5, magnesium_mg=$6, zinc_mg=$7, phosphorus_mg=$8, vitamin_a_mcg=$9, vitamin_c_mg=$10, vitamin_d_iu=$11, vitamin_b12_mcg=$12, folate_mcg=$13
                `, [
                    food.food_id,
                    n[1093] || 0, // Sodium
                    n[1092] || 0, // Potassium
                    n[1087] || 0, // Calcium
                    n[1089] || 0, // Iron
                    n[1090] || 0, // Magnesium
                    n[1095] || 0, // Zinc
                    n[1091] || 0, // Phosphorus
                    n[1104] || 0, // Vitamin A
                    n[1162] || 0, // Vitamin C
                    n[1114] || 0, // Vitamin D
                    n[1178] || 0, // Vitamin B12
                    n[1177] || 0  // Folate
                ]);

                console.log(`   -> SUCCESS: Updated Macros & Micros in database.`);
                successCount++;

            } catch (err) {
                console.error(`   -> ERROR syncing ${food.name}:`, err.message);
                failCount++;
            }

            // Sleep 300ms to respect USDA API rate limits
            await delay(300);
        }

        console.log(`\n======================================`);
        console.log(`SYNC COMPLETE!`);
        console.log(`Successfully synced: ${successCount}`);
        console.log(`Failed / Not Found: ${failCount}`);
        console.log(`======================================`);

    } finally {
        client.release();
        pool.end();
    }
}

syncFoods().catch(console.error);
