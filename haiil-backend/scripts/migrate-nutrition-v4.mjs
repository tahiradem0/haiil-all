// Applies the additive nutrition v4 meal-composer migration.
// Safe to rerun: DDL is guarded and classifications only fill NULL values.
import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Client } = pg;
const here = path.dirname(fileURLToPath(import.meta.url));
const migrationPath = path.join(here, '..', 'sql', 'nutrition-v4-meal-composer.sql');

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  const sql = await fs.readFile(migrationPath, 'utf8');
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query(sql);
    const roles = await client.query(
      `SELECT menu_role, count(*)::int AS n
         FROM foods WHERE is_active = true GROUP BY menu_role ORDER BY menu_role`,
    );
    console.log('Applied nutrition v4 meal-composer migration.');
    console.log('Active food menu roles:', JSON.stringify(roles.rows));
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
