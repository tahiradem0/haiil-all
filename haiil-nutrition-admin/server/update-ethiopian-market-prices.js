const pool = require('./db');

async function updateEthiopianMarketPrices() {
  console.log('🔄 Updating Ethiopian market prices, recipe ingredient costs, and cultural portions in PostgreSQL...');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Update Raw Ingredient Retail Costs in foods table
    // (1 Egg = 20 ETB, 1kg Onion = 100 ETB, 1L Oil = 400 ETB [5L=2000], 1kg Tomato = 100 ETB, etc.)
    await client.query(`
      UPDATE foods SET 
        price_per_kg_etb = 400,
        price_per_portion_etb = 20,
        budget_tier = 'budget_friendly'
      WHERE LOWER(name) LIKE '%egg%' AND is_recipe = false;

      UPDATE foods SET 
        price_per_kg_etb = 100,
        price_per_portion_etb = 10,
        budget_tier = 'budget_friendly'
      WHERE LOWER(name) LIKE '%onion%' OR LOWER(name) LIKE '%shinkurt%';

      UPDATE foods SET 
        price_per_kg_etb = 400,
        price_per_portion_etb = 8,
        budget_tier = 'budget_friendly'
      WHERE LOWER(name) LIKE '%oil%' OR LOWER(name) LIKE '%zeyt%';

      UPDATE foods SET 
        price_per_kg_etb = 100,
        price_per_portion_etb = 10,
        budget_tier = 'budget_friendly'
      WHERE LOWER(name) LIKE '%tomato%' OR LOWER(name) LIKE '%timatim%';

      UPDATE foods SET 
        price_per_kg_etb = 250,
        price_per_portion_etb = 25,
        budget_tier = 'budget_friendly'
      WHERE LOWER(name) LIKE '%shiro%' OR LOWER(name) LIKE '%chickpea%';

      UPDATE foods SET 
        price_per_kg_etb = 220,
        price_per_portion_etb = 25,
        budget_tier = 'budget_friendly'
      WHERE LOWER(name) LIKE '%misir%' OR LOWER(name) LIKE '%lentil%';

      UPDATE foods SET 
        price_per_kg_etb = 200,
        price_per_portion_etb = 25,
        budget_tier = 'budget_friendly'
      WHERE LOWER(name) LIKE '%kik%' OR LOWER(name) LIKE '%split pea%';

      UPDATE foods SET 
        price_per_kg_etb = 180,
        price_per_portion_etb = 25,
        budget_tier = 'budget_friendly'
      WHERE LOWER(name) LIKE '%injera%';

      UPDATE foods SET 
        price_per_kg_etb = 150,
        price_per_portion_etb = 15,
        budget_tier = 'budget_friendly'
      WHERE (LOWER(name) LIKE '%dabo%' OR LOWER(name) LIKE '%bread%') AND is_recipe = false;

      UPDATE foods SET 
        price_per_kg_etb = 1100,
        price_per_portion_etb = 220,
        budget_tier = 'luxury'
      WHERE (LOWER(name) LIKE '%beef%' OR LOWER(name) LIKE '%siga%') AND is_recipe = false;
    `);

    // 2. Update Composite Cooked Dishes with Full Ingredient-Based Costs
    // e.g. Enkulal Firfir = 3 eggs (60) + onion (10) + oil (6) + tomato (8) + seasoning (6) + 2 Dabo (30) = 120 ETB!
    await client.query(`
      UPDATE foods SET 
        price_per_kg_etb = 450,
        price_per_portion_etb = 120,
        budget_tier = 'budget_friendly'
      WHERE LOWER(name) LIKE '%egg firfir%' OR LOWER(name) LIKE '%enkulal firfir%';

      UPDATE foods SET 
        price_per_kg_etb = 350,
        price_per_portion_etb = 110,
        budget_tier = 'budget_friendly'
      WHERE LOWER(name) LIKE '%ful%' OR LOWER(name) LIKE '%fava bean breakfast%';

      UPDATE foods SET 
        price_per_kg_etb = 380,
        price_per_portion_etb = 105,
        budget_tier = 'budget_friendly'
      WHERE (LOWER(name) LIKE '%shiro wot%' OR LOWER(name) LIKE '%shiro wat%');

      UPDATE foods SET 
        price_per_kg_etb = 400,
        price_per_portion_etb = 115,
        budget_tier = 'budget_friendly'
      WHERE (LOWER(name) LIKE '%misir wot%' OR LOWER(name) LIKE '%misir wat%');

      UPDATE foods SET 
        price_per_kg_etb = 360,
        price_per_portion_etb = 105,
        budget_tier = 'budget_friendly'
      WHERE (LOWER(name) LIKE '%kik alicha%' OR LOWER(name) LIKE '%kik wot%');

      UPDATE foods SET 
        price_per_kg_etb = 300,
        price_per_portion_etb = 75,
        budget_tier = 'budget_friendly'
      WHERE (LOWER(name) LIKE '%kinche%' OR LOWER(name) LIKE '%genfo%');

      UPDATE foods SET 
        price_per_kg_etb = 480,
        price_per_portion_etb = 140,
        budget_tier = 'moderate'
      WHERE LOWER(name) LIKE '%chechebsa%';

      UPDATE foods SET 
        price_per_kg_etb = 850,
        price_per_portion_etb = 240,
        budget_tier = 'moderate'
      WHERE (LOWER(name) LIKE '%siga wot%' OR LOWER(name) LIKE '%sega wat%' OR LOWER(name) LIKE '%key wot%');

      UPDATE foods SET 
        price_per_kg_etb = 800,
        price_per_portion_etb = 220,
        budget_tier = 'moderate'
      WHERE (LOWER(name) LIKE '%doro wot%' OR LOWER(name) LIKE '%chicken wot%');

      UPDATE foods SET 
        price_per_kg_etb = 750,
        price_per_portion_etb = 190,
        budget_tier = 'moderate'
      WHERE (LOWER(name) LIKE '%asa wot%' OR LOWER(name) LIKE '%fish wot%');

      UPDATE foods SET 
        price_per_kg_etb = 1200,
        price_per_portion_etb = 300,
        budget_tier = 'luxury'
      WHERE LOWER(name) LIKE '%tibs%';

      UPDATE foods SET 
        price_per_kg_etb = 1400,
        price_per_portion_etb = 430,
        budget_tier = 'luxury'
      WHERE LOWER(name) LIKE '%kitfo%' OR (LOWER(name) LIKE '%kurt%' AND LOWER(name) NOT LIKE '%shinkurt%');
    `);

    // 3. Update food_portions table with real cultural Ethiopian serving names
    // (Never raw grams for Injera or Stews!)
    await client.query(`
      UPDATE food_portions SET portion_name = '1 Teff Injera' 
      WHERE food_id IN (SELECT food_id FROM foods WHERE LOWER(name) = 'injera' OR LOWER(name) LIKE '%teff injera%');

      UPDATE food_portions SET portion_name = '1 big spoon (ladle / ጭልፋ)' 
      WHERE food_id IN (SELECT food_id FROM foods WHERE LOWER(name) LIKE '%wot%' OR LOWER(name) LIKE '%wat%');

      UPDATE food_portions SET portion_name = '3 eggs Firfir (with 2 Dabo)' 
      WHERE food_id IN (SELECT food_id FROM foods WHERE LOWER(name) LIKE '%egg firfir%' OR LOWER(name) LIKE '%enkulal firfir%');

      UPDATE food_portions SET portion_name = '1 bowl (Served with 2 Dabo)' 
      WHERE food_id IN (SELECT food_id FROM foods WHERE LOWER(name) LIKE '%ful%');

      UPDATE food_portions SET portion_name = '1 Dabo (Bread)' 
      WHERE food_id IN (SELECT food_id FROM foods WHERE LOWER(name) LIKE '%dabo%' OR LOWER(name) LIKE '%bread%');

      UPDATE food_portions SET portion_name = '1 bowl (with butter)' 
      WHERE food_id IN (SELECT food_id FROM foods WHERE LOWER(name) LIKE '%kinche%' OR LOWER(name) LIKE '%genfo%');
    `);

    await client.query('COMMIT');
    console.log('✅ Successfully updated Ethiopian market prices, composite dish costs, and cultural portions!');

    const sample = await client.query(`
      SELECT name, price_per_portion_etb, price_per_kg_etb, budget_tier 
      FROM foods 
      WHERE LOWER(name) LIKE '%egg firfir%' OR LOWER(name) LIKE '%shiro wot%' OR LOWER(name) LIKE '%tibs%' OR LOWER(name) LIKE '%kitfo%' OR LOWER(name) = 'injera'
    `);
    console.log('Updated Samples:\n', sample.rows);

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Failed to update Ethiopian market prices:', err);
  } finally {
    client.release();
    pool.end();
  }
}

updateEthiopianMarketPrices();
