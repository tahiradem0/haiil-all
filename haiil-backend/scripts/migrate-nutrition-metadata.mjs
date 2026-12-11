/**
 * HAIIL V2 nutrition metadata migration + backfill.
 *
 * Usage (from haiil-backend):
 *   node scripts/migrate-nutrition-metadata.mjs            # schema + backfill
 *   node scripts/migrate-nutrition-metadata.mjs --schema-only
 *
 * Reads DATABASE_URL from .env. Never prints the connection string.
 * Every statement is idempotent, so rerunning is safe.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config();

const { Client } = pg;
const here = path.dirname(fileURLToPath(import.meta.url));
const sqlFile = path.join(here, '..', 'sql', 'nutrition-v2-metadata.sql');
const schemaOnly = process.argv.includes('--schema-only');

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. Add it to haiil-backend/.env first.');
  process.exit(1);
}

// Keyword → Amharic display name. Used only for foods that still have no
// translation; explicit MealPlanItem translations always win.
const AMHARIC_BY_KEYWORD = [
  ['teff injera', 'የጤፍ እንጀራ'],
  ['injera', 'እንጀራ'],
  ['shiro', 'ሽሮ'],
  ['misir wot', 'የምስር ወጥ'],
  ['misir', 'ምስር'],
  ['kik wot', 'የክክ ወጥ'],
  ['kik', 'ክክ'],
  ['boloke', 'ቦሎቄ'],
  ['doro wot', 'የዶሮ ወጥ'],
  ['doro', 'ዶሮ'],
  ['kitfo', 'ክትፎ'],
  ['dulet', 'ዱለት'],
  ['tibs', 'ጥብስ'],
  ['gomen', 'ጎመን'],
  ['tikil gomen', 'ትክል ጎመን'],
  ['fosolia', 'ፎሶሊያ'],
  ['salata', 'ሰላጣ'],
  ['azifa', 'አዚፋ'],
  ['beyaynetu', 'በያይነቱ'],
  ['minchet', 'ምንጣብ'],
  ['bozena', 'ቦዘና'],
  ['kikil', 'ኪኪል'],
  ['qanta', 'ቀንቶ'],
  ['kurt', 'ቁርጥ'],
  ['genfo', 'ገንፎ'],
  ['kinche', 'ኪንቼ'],
  ['bula', 'ቡላ'],
  ['atmit', 'አትሚት'],
  ['chechebsa', 'ጨጨብሳ'],
  ['firfir', 'ፍርፍር'],
  ['fitfit', 'ፍትፍት'],
  ['ful', 'ፉል'],
  ['dabo', 'ዳቦ'],
  ['ambasha', 'አምባሻ'],
  ['bread', 'ዳቦ'],
  ['egg', 'እንቁላል'],
  ['enkulal', 'እንቁላል'],
  ['milk', 'ወተት'],
  ['wetet', 'ወተት'],
  ['yogurt', 'እርጎ'],
  ['ergo', 'እርጎ'],
  ['ayib', 'አይብ'],
  ['cheese', 'አይብ'],
  ['butter', 'ቅቤ'],
  ['kibe', 'ቅቤ'],
  ['honey', 'ማር'],
  ['tea', 'ሻይ'],
  ['shay', 'ሻይ'],
  ['coffee', 'ቡና'],
  ['buna', 'ቡና'],
  ['banana', 'ሙዝ'],
  ['apple', 'ፖም'],
  ['orange', 'ብርቱካን'],
  ['mango', 'ማንጎ'],
  ['avocado', 'አቮካዶ'],
  ['papaya', 'ፓፓያ'],
  ['rice', 'ሩዝ'],
  ['pasta', 'ፓስታ'],
  ['oat', 'ኦት'],
  ['lentil', 'ምስር'],
  ['chickpea', 'ሽምብራ'],
  ['bean', 'ባቄላ'],
  ['peanut', 'ኦቾሎኒ'],
  ['kolo', 'ቆሎ'],
  ['lupin', 'ጊብቶ'],
  ['gibto', 'ጊብቶ'],
  ['nifro', 'ንፍሮ'],
  ['fish', 'ዓሳ'],
  ['asa', 'ዓሳ'],
  ['tilapia', 'ቲላፒያ'],
  ['tuna', 'ቱና'],
  ['chicken', 'ዶሮ'],
  ['beef', 'ስጋ'],
  ['meat', 'ስጋ'],
  ['siga', 'ስጋ'],
  ['soup', 'ሾርባ'],
  ['broth', 'መረቅ'],
  ['salad', 'ሰላጣ'],
  ['smoothie', 'ስሙዚ'],
  ['juice', 'ጭማቂ'],
  ['water', 'ውሃ'],
];

const SPICY_KEYWORDS = [
  'kitfo', 'dulet', 'tibs', 'wot', 'wat', 'berbere', 'spicy', 'shiro',
  'kikil', 'qanta', 'bozena', 'minchet', 'kurt', 'chili', 'pepper',
];
const INJERA_KEYWORDS = [
  'wot', 'wat', 'tibs', 'shiro', 'misir', 'kik', 'gomen', 'siga', 'doro',
  'asa', 'beyaynetu', 'minchet', 'bozena', 'kikil', 'kitfo', 'dulet', 'stew',
];
const DABO_KEYWORDS = ['dabo', 'bread', 'ambasha', 'ful', 'enkulal', 'egg firfir'];

const PRICE_BY_KEYWORD = [
  ['kitfo', 220], ['dulet', 210], ['doro wot', 200], ['tibs', 190],
  ['beef', 180], ['lamb', 190], ['fish', 160], ['chicken', 150],
  ['shiro', 90], ['misir', 75], ['kik', 75], ['gomen', 60],
  ['egg', 45], ['milk', 40], ['yogurt', 45], ['ayib', 55],
  ['injera', 35], ['dabo', 25], ['bread', 25], ['rice', 60],
  ['banana', 20], ['apple', 30], ['mango', 35], ['avocado', 40],
  ['coffee', 20], ['tea', 15], ['kolo', 25], ['lupin', 25],
];
const DEFAULT_PRICE_BY_TYPE = {
  raw: 55,
  cooked: 95,
  snack: 45,
  beverage: 30,
  supplement: 140,
  ingredient: 30,
  condiment: 20,
  spice: 20,
};

const has = (name, words) => words.some((w) => name.includes(w));
const num = (v, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const sql = fs.readFileSync(sqlFile, 'utf8');
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
    console.log('[schema] nutrition metadata columns verified/added.');

    if (schemaOnly) {
      console.log('[backfill] skipped (--schema-only).');
      return;
    }

    // 1. Reuse real Amharic names already stored on meal plan items.
    const nameRows = await client.query(`
      SELECT i."foodId"::text AS food_id, i."foodNameAm" AS name_am, COUNT(*)::int AS n
        FROM "MealPlanItem" i
       WHERE i."foodNameAm" IS NOT NULL
       GROUP BY i."foodId"::text, i."foodNameAm"
       ORDER BY n DESC
    `);
    const amByFoodId = new Map();
    for (const row of nameRows.rows) {
      if (!/[\u1200-\u137F]/.test(String(row.name_am || ''))) continue;
      if (!amByFoodId.has(row.food_id)) amByFoodId.set(row.food_id, row.name_am);
    }

    const foodRows = await client.query(`
      SELECT f.food_id::text AS food_id, f.name, f.food_type,
             COALESCE(f.name_am, '') AS name_am,
             COALESCE(f.price_per_portion_etb, 0) AS price,
             COALESCE(f.food_type, 'raw') AS food_type
        FROM foods f WHERE f.is_active = true
    `);
    const priceRows = await client.query(`
      SELECT food_id::text AS food_id, AVG(avg_price_per_kg) AS price_per_kg
        FROM food_prices GROUP BY food_id
    `);
    const realPrices = new Map(
      priceRows.rows.map((r) => [r.food_id, Math.round(num(r.price_per_kg, 0) * 0.25)]),
    );

    let updatedNames = 0, updatedPrices = 0, updatedMeta = 0;
    for (const food of foodRows.rows) {
      const name = String(food.name || '').toLowerCase().trim();
      const amFromHistory = amByFoodId.get(food.food_id);
      const keywordAm = AMHARIC_BY_KEYWORD.find(([kw]) => name.includes(kw))?.[1] || '';
      const am = amFromHistory || keywordAm;

      // food_prices is authoritative; the migration default of 65 is not.
      let price = realPrices.get(food.food_id) || 0;
      if (!price) {
        price = PRICE_BY_KEYWORD.find(([kw]) => name.includes(kw))?.[1]
          ?? DEFAULT_PRICE_BY_TYPE[food.food_type]
          ?? 65;
        updatedPrices++;
      }
      const tier = price <= 95 ? 'low' : price <= 220 ? 'medium' : 'high';
      const spice = has(name, SPICY_KEYWORDS) ? 'spicy' : 'mild';
      const vehicle = has(name, DABO_KEYWORDS)
        ? 'dabo'
        : has(name, INJERA_KEYWORDS)
          ? 'injera'
          : 'none';

      if (am && !food.name_am) updatedNames++;
      updatedMeta++;

      await client.query(
        `UPDATE foods
            SET name_am               = COALESCE(NULLIF(name_am, ''), $2),
                price_per_portion_etb = $3,
                budget_tier           = $4,
                spice_level           = $5,
                vehicle_type          = $6
          WHERE food_id = $1::uuid`,
        [food.food_id, am, price, tier, spice, vehicle],
      );
    }

    console.log(`[backfill] ${foodRows.rows.length} active foods processed ` +
      `(${updatedNames} Amharic names added, ${updatedPrices} prices defaulted).`);

    const counts = await client.query(`
      SELECT COUNT(*)::int AS foods,
             COUNT(*) FILTER (WHERE COALESCE(name_am, '') <> '')::int AS with_am,
             COUNT(*) FILTER (WHERE COALESCE(price_per_portion_etb, 0) > 0)::int AS priced
        FROM foods WHERE is_active = true
    `);
    console.log('[verify]', JSON.stringify(counts.rows[0]));
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('[migration] failed:', err?.message || err);
  process.exit(1);
});
