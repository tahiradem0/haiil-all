// Applies the additive nutrition v5 catalogue-quality migration.
// Safe to rerun: inserts are guarded, draft dishes stay inactive, and no
// nutrition, portion or price values are invented.
import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Client } = pg;
const here = path.dirname(fileURLToPath(import.meta.url));
const migrationPath = path.join(here, '..', 'sql', 'nutrition-v5-catalog-quality.sql');

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  const sql = await fs.readFile(migrationPath, 'utf8');
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query(sql);
    const summary = await client.query(
      `SELECT menu_role, is_active, count(*)::int AS n
         FROM foods
        WHERE menu_role IS NOT NULL
        GROUP BY menu_role, is_active
        ORDER BY menu_role, is_active DESC`,
    );
    const suitability = await client.query(
      `SELECT count(*)::int AS rows, count(DISTINCT food_id)::int AS foods
         FROM food_meal_suitability`,
    );
    const pairings = await client.query(`SELECT count(*)::int AS n FROM food_pairing_rules`);
    console.log('Applied nutrition v5 catalogue-quality migration.');
    console.log('Menu roles:', JSON.stringify(summary.rows));
    console.log('Suitability:', JSON.stringify(suitability.rows[0]));
    console.log('Pairing rules:', JSON.stringify(pairings.rows[0]));
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
