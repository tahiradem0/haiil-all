require('dotenv').config({ path: '../.env' });
const pool = require('./db');
const { GoogleGenAI } = require('@google/genai');
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY.replace(/['"]/g, '') });

const COMMON_TAGS = ['Vegan', 'Vegetarian', 'Gluten-Free', 'Keto', 'High-Protein', 'Low-Carb', 'Heart-Healthy', 'Diabetic-Friendly'];
const COMMON_ALLERGENS = ['Dairy', 'Tree Nuts', 'Peanuts', 'Wheat', 'Soy', 'Eggs', 'Fish', 'Shellfish', 'Sesame'];

async function setupTagsAndAllergens() {
    console.log('Ensuring common tags and allergens exist...');
    const tagMap = {};
    const allergenMap = {};

    for (const tag of COMMON_TAGS) {
        const res = await pool.query(`
            INSERT INTO food_tags (name) VALUES ($1) ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING tag_id
        `, [tag]);
        tagMap[tag] = res.rows[0].tag_id;
    }

    for (const allergen of COMMON_ALLERGENS) {
        const res = await pool.query(`
            INSERT INTO allergens (name) VALUES ($1) ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING allergen_id
        `, [allergen]);
        allergenMap[allergen] = res.rows[0].allergen_id;
    }

    return { tagMap, allergenMap };
}

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function enrichDatabase() {
    console.log('🚀 Starting Bulk AI Database Enrichment...');
    if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY not found');

    const { tagMap, allergenMap } = await setupTagsAndAllergens();

    const foodsRes = await pool.query(`
        SELECT f.food_id, f.name, f.food_type, m.calories_kcal, m.protein_g, m.carbs_g, m.fat_g 
        FROM foods f
        LEFT JOIN food_macronutrients m ON f.food_id = m.food_id
        WHERE m.calories_kcal IS NOT NULL
        ORDER BY f.name ASC
    `);

    const foods = foodsRes.rows;
    console.log(`Found ${foods.length} foods to enrich.`);

    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < foods.length; i++) {
        const f = foods[i];
        console.log(`[${i + 1}/${foods.length}] Enriching: ${f.name}...`);
        try {
            const prompt = `
You are an expert AI Nutritionist. Analyze the food "${f.name}" (Type: ${f.food_type}).
Macros per 100g: ${f.calories_kcal} kcal, ${f.protein_g}g protein, ${f.carbs_g}g carbs, ${f.fat_g}g fat.

Provide a JSON object with:
1. "tags": An array of tags that apply, chosen ONLY from this list: ${JSON.stringify(COMMON_TAGS)}.
2. "allergens": An array of allergens it likely contains, chosen ONLY from this list: ${JSON.stringify(COMMON_ALLERGENS)}.
3. "micros": Estimated values for: iron_mg, calcium_mg, vitamin_c_mg, vitamin_d_iu, potassium_mg. (Numbers only, 0 if negligible).
4. "goal_scores": { fat_loss_score (0-1), muscle_gain_score (0-1), endurance_score (0-1), heart_health_score (0-1), diabetes_score (0-1) }
5. "quality": { glycemic_index (0-100), satiety_score (0-1), nutrient_density_score (0-1) }

Output ONLY a raw JSON object, no markdown wrappers (\`\`\`json).
`;
            
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: prompt,
                config: { temperature: 0.1 }
            });

            let text = response.text;
            if (text.startsWith('\`\`\`json')) text = text.replace(/^\`\`\`json\n/, '').replace(/\n\`\`\`$/, '');
            else if (text.startsWith('\`\`\`')) text = text.replace(/^\`\`\`\n/, '').replace(/\n\`\`\`$/, '');
            
            const data = JSON.parse(text);

            await pool.query('BEGIN');

            // Insert Micros
            if (data.micros) {
                await pool.query(`
                    INSERT INTO food_micronutrients (food_id, iron_mg, calcium_mg, vitamin_c_mg, vitamin_d_iu, potassium_mg)
                    VALUES ($1, $2, $3, $4, $5, $6)
                    ON CONFLICT (food_id) DO UPDATE SET
                    iron_mg = EXCLUDED.iron_mg, calcium_mg = EXCLUDED.calcium_mg, vitamin_c_mg = EXCLUDED.vitamin_c_mg,
                    vitamin_d_iu = EXCLUDED.vitamin_d_iu, potassium_mg = EXCLUDED.potassium_mg
                `, [f.food_id, data.micros.iron_mg||0, data.micros.calcium_mg||0, data.micros.vitamin_c_mg||0, data.micros.vitamin_d_iu||0, data.micros.potassium_mg||0]);
            }

            // Insert Tags
            if (data.tags && Array.isArray(data.tags)) {
                await pool.query('DELETE FROM food_tag_map WHERE food_id = $1', [f.food_id]);
                for (let t of data.tags) {
                    if (tagMap[t]) await pool.query('INSERT INTO food_tag_map (food_id, tag_id) VALUES ($1, $2)', [f.food_id, tagMap[t]]);
                }
            }

            // Insert Allergens
            if (data.allergens && Array.isArray(data.allergens)) {
                await pool.query('DELETE FROM food_allergens WHERE food_id = $1', [f.food_id]);
                for (let a of data.allergens) {
                    if (allergenMap[a]) await pool.query('INSERT INTO food_allergens (food_id, allergen_id) VALUES ($1, $2)', [f.food_id, allergenMap[a]]);
                }
            }

            // Insert Goal Scores
            if (data.goal_scores) {
                await pool.query(`
                    INSERT INTO food_goal_scores (food_id, fat_loss_score, muscle_gain_score, endurance_score, heart_health_score, diabetes_score)
                    VALUES ($1, $2, $3, $4, $5, $6)
                    ON CONFLICT (food_id) DO UPDATE SET
                    fat_loss_score = EXCLUDED.fat_loss_score, muscle_gain_score = EXCLUDED.muscle_gain_score,
                    endurance_score = EXCLUDED.endurance_score, heart_health_score = EXCLUDED.heart_health_score,
                    diabetes_score = EXCLUDED.diabetes_score
                `, [f.food_id, data.goal_scores.fat_loss_score||0, data.goal_scores.muscle_gain_score||0, data.goal_scores.endurance_score||0, data.goal_scores.heart_health_score||0, data.goal_scores.diabetes_score||0]);
            }

            // Insert Quality Metrics
            if (data.quality) {
                await pool.query(`
                    INSERT INTO food_quality_metrics (food_id, glycemic_index, glycemic_load, satiety_score, inflammation_score, nutrient_density_score, protein_quality_score)
                    VALUES ($1, $2, $3, $4, $5, $6, $7)
                    ON CONFLICT (food_id) DO UPDATE SET
                    glycemic_index = EXCLUDED.glycemic_index, glycemic_load = EXCLUDED.glycemic_load,
                    satiety_score = EXCLUDED.satiety_score, inflammation_score = EXCLUDED.inflammation_score,
                    nutrient_density_score = EXCLUDED.nutrient_density_score, protein_quality_score = EXCLUDED.protein_quality_score
                `, [f.food_id, data.quality.glycemic_index||0, data.quality.glycemic_load||0, data.quality.satiety_score||0, data.quality.inflammation_score||0, data.quality.nutrient_density_score||0, data.quality.protein_quality_score||0]);
            }
            
            await pool.query('COMMIT');
            successCount++;

        } catch (err) {
            await pool.query('ROLLBACK');
            console.error(`❌ Failed ${f.name}:`, err.message);
            failCount++;
        }
        
        await delay(2000); // 2 second delay to prevent rate limits
    }

    console.log(`\n✅ Finished! Success: ${successCount}, Failed: ${failCount}`);
    process.exit(0);
}

enrichDatabase().catch(err => {
    console.error('Fatal Error:', err);
    process.exit(1);
});
