const pool = require('./db');
const seedData = require('./seed-data.json');

async function updatePrices() {
  console.log('🔄 Batch updating food prices in Neon PostgreSQL...');
  const client = await pool.connect();
  try {
    const pricedFoods = seedData.foods.filter(f => f.price_per_kg_etb);
    console.log(`Found ${pricedFoods.length} priced foods in seed data.`);

    // Build values list
    const names = [];
    const kgPrices = [];
    const portionPrices = [];
    const tiers = [];

    for (const f of pricedFoods) {
      names.push(f.name.toLowerCase().trim());
      kgPrices.push(f.price_per_kg_etb);
      portionPrices.push(f.price_per_portion_etb || Math.round(f.price_per_kg_etb * 0.1));
      tiers.push(f.budget_tier || 'budget_friendly');
    }

    const query = `
      UPDATE foods AS f
      SET price_per_kg_etb = v.kg_price,
          price_per_portion_etb = v.portion_price,
          budget_tier = v.tier
      FROM (
        SELECT 
          UNNEST($1::text[]) AS name,
          UNNEST($2::float[]) AS kg_price,
          UNNEST($3::float[]) AS portion_price,
          UNNEST($4::text[]) AS tier
      ) AS v
      WHERE LOWER(TRIM(f.name)) = v.name
    `;

    const res = await client.query(query, [names, kgPrices, portionPrices, tiers]);
    console.log(`✅ Successfully updated ${res.rowCount} foods in PostgreSQL in a single query!`);

    // Check remaining unpriced foods and apply sensible defaults based on category/culture
    const defaultRes = await client.query(`
      UPDATE foods
      SET price_per_kg_etb = CASE 
            WHEN food_culture = 'ethiopian' AND LOWER(name) LIKE '%wot%' THEN 350
            WHEN food_culture = 'ethiopian' AND LOWER(name) LIKE '%tibs%' THEN 950
            WHEN food_culture = 'ethiopian' AND LOWER(name) LIKE '%injera%' THEN 180
            WHEN LOWER(name) LIKE '%beef%' OR LOWER(name) LIKE '%meat%' THEN 1100
            WHEN LOWER(name) LIKE '%chicken%' THEN 750
            WHEN LOWER(name) LIKE '%fish%' THEN 650
            WHEN LOWER(name) LIKE '%egg%' THEN 300
            WHEN LOWER(name) LIKE '%lentil%' OR LOWER(name) LIKE '%bean%' THEN 220
            WHEN LOWER(name) LIKE '%rice%' OR LOWER(name) LIKE '%pasta%' THEN 160
            ELSE 200
          END,
          price_per_portion_etb = CASE
            WHEN food_culture = 'ethiopian' AND LOWER(name) LIKE '%wot%' THEN 45
            WHEN food_culture = 'ethiopian' AND LOWER(name) LIKE '%tibs%' THEN 120
            WHEN food_culture = 'ethiopian' AND LOWER(name) LIKE '%injera%' THEN 25
            WHEN LOWER(name) LIKE '%beef%' OR LOWER(name) LIKE '%meat%' THEN 140
            WHEN LOWER(name) LIKE '%chicken%' THEN 100
            WHEN LOWER(name) LIKE '%fish%' THEN 85
            WHEN LOWER(name) LIKE '%egg%' THEN 20
            WHEN LOWER(name) LIKE '%lentil%' OR LOWER(name) LIKE '%bean%' THEN 30
            WHEN LOWER(name) LIKE '%rice%' OR LOWER(name) LIKE '%pasta%' THEN 20
            ELSE 30
          END,
          budget_tier = CASE
            WHEN (LOWER(name) LIKE '%beef%' OR LOWER(name) LIKE '%tibs%' OR (LOWER(name) LIKE '%kurt%' AND LOWER(name) NOT LIKE '%shinkurt%') OR LOWER(name) LIKE '%kitfo%') AND LOWER(name) NOT LIKE '%shinkurt%' THEN 'luxury'
            WHEN LOWER(name) LIKE '%chicken%' OR LOWER(name) LIKE '%fish%' OR (LOWER(name) LIKE '%siga%' AND LOWER(name) LIKE '%wot%') THEN 'moderate'
            ELSE 'budget_friendly'
          END
      WHERE price_per_kg_etb = 0 OR price_per_kg_etb IS NULL
    `);
    console.log(`✅ Default fallback prices applied to ${defaultRes.rowCount} remaining foods.`);

    const countRes = await client.query(`
      SELECT 
        count(*) as total, 
        count(CASE WHEN price_per_kg_etb > 0 THEN 1 END) as priced,
        count(CASE WHEN budget_tier = 'budget_friendly' THEN 1 END) as budget,
        count(CASE WHEN budget_tier = 'moderate' THEN 1 END) as moderate,
        count(CASE WHEN budget_tier = 'luxury' THEN 1 END) as luxury
      FROM foods
    `);
    console.log('📊 Current Database Status:', countRes.rows[0]);

  } catch (err) {
    console.error('❌ Failed to update prices:', err);
  } finally {
    client.release();
    pool.end();
  }
}

updatePrices();
