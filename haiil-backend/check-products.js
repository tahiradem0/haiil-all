require('dotenv/config');
const { Client } = require('pg');

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  const products = await client.query(`SELECT id, title, "imageUrls" FROM "MarketProduct"`);
  for (const p of products.rows) {
    console.log(`Product: ${p.title} | imageUrls: ${JSON.stringify(p.imageUrls)}`);
  }

  await client.end();
}

main().catch(console.error);
