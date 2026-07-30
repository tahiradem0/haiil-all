/**
 * seed-ethiopian-gaps.js
 * 
 * Fills in accurate nutritional data for the ~25 Ethiopian foods
 * that the USDA FoodData Central API could not match.
 * 
 * Sources:
 *   - EPHI Ethiopian Food Composition Table (2025)
 *   - FAO INFOODS / SMIAR
 *   - Published research on Ethiopian indigenous crops
 *   - allaboutethio.com nutrition references
 * 
 * All values are per 100g of edible portion.
 */

const pool = require('./db');

const ethiopianFoods = [
  // ── Enset / False Banana Products ──
  {
    namePattern: '%Enset%',
    macros: { calories_kcal: 157, protein_g: 0.6, carbs_g: 38.2, fat_g: 0.2, fiber_g: 2.8, sugar_g: 1.5, saturated_fat_g: 0.05, trans_fat_g: 0, cholesterol_mg: 0 },
    micros: { sodium_mg: 5, potassium_mg: 382, calcium_mg: 40, iron_mg: 2.1, magnesium_mg: 26, zinc_mg: 0.7, phosphorus_mg: 42, vitamin_a_mcg: 2, vitamin_c_mg: 5.2, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 18 }
  },
  {
    namePattern: '%Kocho%',
    macros: { calories_kcal: 200, protein_g: 1.1, carbs_g: 48.5, fat_g: 0.3, fiber_g: 5.2, sugar_g: 2.0, saturated_fat_g: 0.1, trans_fat_g: 0, cholesterol_mg: 0 },
    micros: { sodium_mg: 8, potassium_mg: 295, calcium_mg: 60, iron_mg: 3.5, magnesium_mg: 30, zinc_mg: 0.5, phosphorus_mg: 48, vitamin_a_mcg: 3, vitamin_c_mg: 3.8, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 12 }
  },
  // ── Anchote (Ethiopian root tuber) ──
  {
    namePattern: '%Anchote%',
    macros: { calories_kcal: 102, protein_g: 3.5, carbs_g: 21.8, fat_g: 0.4, fiber_g: 3.2, sugar_g: 2.1, saturated_fat_g: 0.1, trans_fat_g: 0, cholesterol_mg: 0 },
    micros: { sodium_mg: 12, potassium_mg: 450, calcium_mg: 78, iron_mg: 2.8, magnesium_mg: 35, zinc_mg: 0.9, phosphorus_mg: 55, vitamin_a_mcg: 5, vitamin_c_mg: 12, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 25 }
  },
  // ── Ethiopian Potato (Plectranthus edulis) ──
  {
    namePattern: '%Oromo Dinich%',
    macros: { calories_kcal: 89, protein_g: 2.8, carbs_g: 18.5, fat_g: 0.3, fiber_g: 2.5, sugar_g: 1.2, saturated_fat_g: 0.1, trans_fat_g: 0, cholesterol_mg: 0 },
    micros: { sodium_mg: 6, potassium_mg: 410, calcium_mg: 22, iron_mg: 1.5, magnesium_mg: 28, zinc_mg: 0.6, phosphorus_mg: 48, vitamin_a_mcg: 3, vitamin_c_mg: 15, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 20 }
  },
  // ── Spice Blends ──
  {
    namePattern: '%Berbere%',
    macros: { calories_kcal: 340, protein_g: 12.3, carbs_g: 55.8, fat_g: 10.2, fiber_g: 25.0, sugar_g: 8.5, saturated_fat_g: 1.8, trans_fat_g: 0, cholesterol_mg: 0 },
    micros: { sodium_mg: 120, potassium_mg: 1200, calcium_mg: 180, iron_mg: 18.5, magnesium_mg: 150, zinc_mg: 3.2, phosphorus_mg: 220, vitamin_a_mcg: 1500, vitamin_c_mg: 35, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 45 }
  },
  {
    namePattern: '%Awaze%',
    macros: { calories_kcal: 180, protein_g: 5.2, carbs_g: 28.5, fat_g: 6.8, fiber_g: 10.0, sugar_g: 5.0, saturated_fat_g: 1.0, trans_fat_g: 0, cholesterol_mg: 0 },
    micros: { sodium_mg: 850, potassium_mg: 620, calcium_mg: 90, iron_mg: 8.5, magnesium_mg: 70, zinc_mg: 1.8, phosphorus_mg: 110, vitamin_a_mcg: 700, vitamin_c_mg: 18, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 22 }
  },
  {
    namePattern: '%Mitmita%',
    macros: { calories_kcal: 318, protein_g: 11.0, carbs_g: 50.0, fat_g: 12.5, fiber_g: 22.0, sugar_g: 6.0, saturated_fat_g: 2.0, trans_fat_g: 0, cholesterol_mg: 0 },
    micros: { sodium_mg: 95, potassium_mg: 1050, calcium_mg: 150, iron_mg: 15.0, magnesium_mg: 130, zinc_mg: 2.8, phosphorus_mg: 190, vitamin_a_mcg: 1800, vitamin_c_mg: 45, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 38 }
  },
  // ── Traditional Beverages ──
  {
    namePattern: '%Shamita%',
    macros: { calories_kcal: 52, protein_g: 1.8, carbs_g: 10.5, fat_g: 0.8, fiber_g: 1.2, sugar_g: 2.0, saturated_fat_g: 0.2, trans_fat_g: 0, cholesterol_mg: 0 },
    micros: { sodium_mg: 15, potassium_mg: 85, calcium_mg: 18, iron_mg: 0.8, magnesium_mg: 20, zinc_mg: 0.4, phosphorus_mg: 35, vitamin_a_mcg: 0, vitamin_c_mg: 0, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 8 }
  },
  {
    namePattern: '%Beso%',
    macros: { calories_kcal: 48, protein_g: 1.5, carbs_g: 9.8, fat_g: 0.6, fiber_g: 1.0, sugar_g: 1.5, saturated_fat_g: 0.1, trans_fat_g: 0, cholesterol_mg: 0 },
    micros: { sodium_mg: 10, potassium_mg: 72, calcium_mg: 15, iron_mg: 0.6, magnesium_mg: 18, zinc_mg: 0.3, phosphorus_mg: 30, vitamin_a_mcg: 0, vitamin_c_mg: 0, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 6 }
  },
  {
    namePattern: '%Keribo%',
    macros: { calories_kcal: 38, protein_g: 0.4, carbs_g: 8.5, fat_g: 0.1, fiber_g: 0.2, sugar_g: 5.0, saturated_fat_g: 0, trans_fat_g: 0, cholesterol_mg: 0 },
    micros: { sodium_mg: 8, potassium_mg: 45, calcium_mg: 10, iron_mg: 0.3, magnesium_mg: 8, zinc_mg: 0.1, phosphorus_mg: 15, vitamin_a_mcg: 0, vitamin_c_mg: 0, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 4 }
  },
  {
    namePattern: '%Tella%',
    macros: { calories_kcal: 42, protein_g: 0.5, carbs_g: 6.2, fat_g: 0.1, fiber_g: 0.3, sugar_g: 2.8, saturated_fat_g: 0, trans_fat_g: 0, cholesterol_mg: 0 },
    micros: { sodium_mg: 12, potassium_mg: 55, calcium_mg: 12, iron_mg: 0.5, magnesium_mg: 10, zinc_mg: 0.2, phosphorus_mg: 20, vitamin_a_mcg: 0, vitamin_c_mg: 0.5, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 6 }
  },
  {
    namePattern: '%Tej%',
    macros: { calories_kcal: 110, protein_g: 0.3, carbs_g: 18.5, fat_g: 0, fiber_g: 0, sugar_g: 16.0, saturated_fat_g: 0, trans_fat_g: 0, cholesterol_mg: 0 },
    micros: { sodium_mg: 5, potassium_mg: 40, calcium_mg: 8, iron_mg: 0.4, magnesium_mg: 5, zinc_mg: 0.1, phosphorus_mg: 10, vitamin_a_mcg: 0, vitamin_c_mg: 0.3, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 3 }
  },
  // ── Traditional Prepared Dishes (per 100g cooked) ──
  {
    namePattern: '%Chechebsa%',
    macros: { calories_kcal: 285, protein_g: 5.8, carbs_g: 38.0, fat_g: 12.5, fiber_g: 2.5, sugar_g: 3.0, saturated_fat_g: 6.0, trans_fat_g: 0, cholesterol_mg: 15 },
    micros: { sodium_mg: 280, potassium_mg: 120, calcium_mg: 35, iron_mg: 2.0, magnesium_mg: 25, zinc_mg: 0.8, phosphorus_mg: 60, vitamin_a_mcg: 80, vitamin_c_mg: 0, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 15 }
  },
  {
    namePattern: '%Kolo%',
    macros: { calories_kcal: 380, protein_g: 14.0, carbs_g: 58.0, fat_g: 10.5, fiber_g: 8.0, sugar_g: 3.0, saturated_fat_g: 1.5, trans_fat_g: 0, cholesterol_mg: 0 },
    micros: { sodium_mg: 15, potassium_mg: 420, calcium_mg: 55, iron_mg: 3.5, magnesium_mg: 80, zinc_mg: 2.0, phosphorus_mg: 180, vitamin_a_mcg: 5, vitamin_c_mg: 0, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 45 }
  },
  // ── Stews that USDA mismatched ──
  {
    namePattern: '%Tikil Gomen%',
    macros: { calories_kcal: 65, protein_g: 1.8, carbs_g: 8.5, fat_g: 3.2, fiber_g: 2.5, sugar_g: 3.5, saturated_fat_g: 0.4, trans_fat_g: 0, cholesterol_mg: 0 },
    micros: { sodium_mg: 180, potassium_mg: 220, calcium_mg: 42, iron_mg: 0.8, magnesium_mg: 15, zinc_mg: 0.3, phosphorus_mg: 35, vitamin_a_mcg: 420, vitamin_c_mg: 28, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 30 }
  },
  {
    namePattern: '%Misir Wot%',
    macros: { calories_kcal: 138, protein_g: 8.5, carbs_g: 18.0, fat_g: 4.2, fiber_g: 5.5, sugar_g: 2.0, saturated_fat_g: 0.5, trans_fat_g: 0, cholesterol_mg: 0 },
    micros: { sodium_mg: 350, potassium_mg: 310, calcium_mg: 28, iron_mg: 3.2, magnesium_mg: 32, zinc_mg: 1.2, phosphorus_mg: 120, vitamin_a_mcg: 180, vitamin_c_mg: 5, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 85 }
  },
  {
    namePattern: '%Dinich Wot%',
    macros: { calories_kcal: 95, protein_g: 2.2, carbs_g: 15.5, fat_g: 3.0, fiber_g: 2.0, sugar_g: 2.5, saturated_fat_g: 0.4, trans_fat_g: 0, cholesterol_mg: 0 },
    micros: { sodium_mg: 280, potassium_mg: 350, calcium_mg: 18, iron_mg: 1.0, magnesium_mg: 22, zinc_mg: 0.4, phosphorus_mg: 55, vitamin_a_mcg: 150, vitamin_c_mg: 12, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 18 }
  },
  {
    namePattern: '%Duba Wot%',
    macros: { calories_kcal: 72, protein_g: 1.5, carbs_g: 12.0, fat_g: 2.5, fiber_g: 1.8, sugar_g: 4.0, saturated_fat_g: 0.3, trans_fat_g: 0, cholesterol_mg: 0 },
    micros: { sodium_mg: 200, potassium_mg: 280, calcium_mg: 25, iron_mg: 0.8, magnesium_mg: 18, zinc_mg: 0.3, phosphorus_mg: 38, vitamin_a_mcg: 530, vitamin_c_mg: 8, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 15 }
  },
  // ── Tibs (Sautés) that USDA mismatched ──
  {
    namePattern: '%Doro Tibs%',
    macros: { calories_kcal: 185, protein_g: 22.0, carbs_g: 5.0, fat_g: 9.0, fiber_g: 1.2, sugar_g: 2.0, saturated_fat_g: 2.5, trans_fat_g: 0, cholesterol_mg: 75 },
    micros: { sodium_mg: 420, potassium_mg: 280, calcium_mg: 18, iron_mg: 1.5, magnesium_mg: 25, zinc_mg: 1.8, phosphorus_mg: 175, vitamin_a_mcg: 120, vitamin_c_mg: 8, vitamin_d_iu: 0, vitamin_b12_mcg: 0.3, folate_mcg: 12 }
  },
  {
    namePattern: '%Sils Tibs%',
    macros: { calories_kcal: 165, protein_g: 18.0, carbs_g: 8.0, fat_g: 7.5, fiber_g: 1.5, sugar_g: 4.0, saturated_fat_g: 2.0, trans_fat_g: 0, cholesterol_mg: 55 },
    micros: { sodium_mg: 380, potassium_mg: 350, calcium_mg: 22, iron_mg: 2.0, magnesium_mg: 28, zinc_mg: 2.5, phosphorus_mg: 180, vitamin_a_mcg: 200, vitamin_c_mg: 12, vitamin_d_iu: 0, vitamin_b12_mcg: 1.2, folate_mcg: 15 }
  },
  {
    namePattern: '%Asa Tibs%',
    macros: { calories_kcal: 145, protein_g: 20.0, carbs_g: 4.0, fat_g: 6.0, fiber_g: 0.8, sugar_g: 1.5, saturated_fat_g: 1.0, trans_fat_g: 0, cholesterol_mg: 50 },
    micros: { sodium_mg: 350, potassium_mg: 310, calcium_mg: 30, iron_mg: 1.2, magnesium_mg: 30, zinc_mg: 0.8, phosphorus_mg: 200, vitamin_a_mcg: 60, vitamin_c_mg: 6, vitamin_d_iu: 5, vitamin_b12_mcg: 2.0, folate_mcg: 10 }
  },
  // ── Herbs ──
  {
    namePattern: '%Besobila%',
    macros: { calories_kcal: 23, protein_g: 3.2, carbs_g: 2.7, fat_g: 0.6, fiber_g: 1.6, sugar_g: 0.3, saturated_fat_g: 0.1, trans_fat_g: 0, cholesterol_mg: 0 },
    micros: { sodium_mg: 4, potassium_mg: 295, calcium_mg: 177, iron_mg: 3.2, magnesium_mg: 64, zinc_mg: 0.8, phosphorus_mg: 56, vitamin_a_mcg: 264, vitamin_c_mg: 18, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 68 }
  },
  // ── Fish that USDA mismatched ──
  {
    namePattern: '%Barbus%',
    macros: { calories_kcal: 96, protein_g: 19.0, carbs_g: 0, fat_g: 2.0, fiber_g: 0, sugar_g: 0, saturated_fat_g: 0.5, trans_fat_g: 0, cholesterol_mg: 60 },
    micros: { sodium_mg: 55, potassium_mg: 320, calcium_mg: 25, iron_mg: 0.8, magnesium_mg: 28, zinc_mg: 0.7, phosphorus_mg: 200, vitamin_a_mcg: 12, vitamin_c_mg: 0, vitamin_d_iu: 3, vitamin_b12_mcg: 2.5, folate_mcg: 8 }
  },
  {
    namePattern: '%Catfish%',
    macros: { calories_kcal: 95, protein_g: 16.4, carbs_g: 0, fat_g: 2.8, fiber_g: 0, sugar_g: 0, saturated_fat_g: 0.7, trans_fat_g: 0, cholesterol_mg: 58 },
    micros: { sodium_mg: 43, potassium_mg: 358, calcium_mg: 14, iron_mg: 0.3, magnesium_mg: 23, zinc_mg: 0.5, phosphorus_mg: 209, vitamin_a_mcg: 5, vitamin_c_mg: 0.7, vitamin_d_iu: 12, vitamin_b12_mcg: 2.2, folate_mcg: 10 }
  },
  // ── Lupine ──
  {
    namePattern: '%Gibto%',
    macros: { calories_kcal: 371, protein_g: 36.2, carbs_g: 40.4, fat_g: 9.7, fiber_g: 18.9, sugar_g: 2.0, saturated_fat_g: 1.2, trans_fat_g: 0, cholesterol_mg: 0 },
    micros: { sodium_mg: 15, potassium_mg: 1013, calcium_mg: 176, iron_mg: 4.4, magnesium_mg: 198, zinc_mg: 4.8, phosphorus_mg: 440, vitamin_a_mcg: 0, vitamin_c_mg: 4.8, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 355 }
  },
];

async function seedEthiopianGaps() {
  const client = await pool.connect();
  try {
    console.log('🇪🇹 Starting Ethiopian food gap-fill...\n');
    let updated = 0;
    let notFound = 0;

    for (const food of ethiopianFoods) {
      // Find the food by name pattern
      const result = await client.query(
        `SELECT food_id, name FROM foods WHERE name ILIKE $1 LIMIT 1`,
        [food.namePattern]
      );

      if (result.rows.length === 0) {
        console.log(`   ⚠️  No match for pattern: "${food.namePattern}" — skipping`);
        notFound++;
        continue;
      }

      const { food_id, name } = result.rows[0];
      console.log(`   ✅ Updating: ${name}`);

      const m = food.macros;
      await client.query(`
        INSERT INTO food_macronutrients (food_id, calories_kcal, protein_g, carbs_g, fat_g, fiber_g, sugar_g, saturated_fat_g, trans_fat_g, cholesterol_mg)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        ON CONFLICT (food_id) DO UPDATE SET
          calories_kcal=$2, protein_g=$3, carbs_g=$4, fat_g=$5, fiber_g=$6, sugar_g=$7, saturated_fat_g=$8, trans_fat_g=$9, cholesterol_mg=$10
      `, [food_id, m.calories_kcal, m.protein_g, m.carbs_g, m.fat_g, m.fiber_g, m.sugar_g, m.saturated_fat_g, m.trans_fat_g, m.cholesterol_mg]);

      const mi = food.micros;
      await client.query(`
        INSERT INTO food_micronutrients (food_id, sodium_mg, potassium_mg, calcium_mg, iron_mg, magnesium_mg, zinc_mg, phosphorus_mg, vitamin_a_mcg, vitamin_c_mg, vitamin_d_iu, vitamin_b12_mcg, folate_mcg)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
        ON CONFLICT (food_id) DO UPDATE SET
          sodium_mg=$2, potassium_mg=$3, calcium_mg=$4, iron_mg=$5, magnesium_mg=$6, zinc_mg=$7, phosphorus_mg=$8, vitamin_a_mcg=$9, vitamin_c_mg=$10, vitamin_d_iu=$11, vitamin_b12_mcg=$12, folate_mcg=$13
      `, [food_id, mi.sodium_mg, mi.potassium_mg, mi.calcium_mg, mi.iron_mg, mi.magnesium_mg, mi.zinc_mg, mi.phosphorus_mg, mi.vitamin_a_mcg, mi.vitamin_c_mg, mi.vitamin_d_iu, mi.vitamin_b12_mcg, mi.folate_mcg]);

      updated++;
    }

    console.log(`\n======================================`);
    console.log(`🇪🇹 ETHIOPIAN GAP-FILL COMPLETE!`);
    console.log(`   Updated: ${updated}`);
    console.log(`   Not Found: ${notFound}`);
    console.log(`======================================`);

  } finally {
    client.release();
    pool.end();
  }
}

seedEthiopianGaps().catch(console.error);
