require('dotenv/config');
const { Client } = require('pg');

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  console.log('Connected to database');

  // Fix MarketProduct imageUrls - remove blob: entries
  const products = await client.query(`SELECT id, "imageUrls" FROM "MarketProduct"`);
  let fixedProducts = 0;
  for (const p of products.rows) {
    if (p.imageUrls && p.imageUrls.some(u => u && u.startsWith('blob:'))) {
      const cleaned = p.imageUrls.filter(u => u && !u.startsWith('blob:'));
      await client.query(`UPDATE "MarketProduct" SET "imageUrls" = $1 WHERE id = $2`, [cleaned, p.id]);
      fixedProducts++;
    }
  }
  console.log(`Fixed ${fixedProducts} products with blob URLs`);

  // Fix GymAdmin gallery - remove blob: entries
  const gyms = await client.query(`SELECT id, gallery, "logoUrl" FROM "GymAdmin"`);
  let fixedGyms = 0;
  for (const g of gyms.rows) {
    let updateParts = [];
    let params = [];
    let paramIdx = 1;

    if (g.logoUrl && g.logoUrl.startsWith('blob:')) {
      updateParts.push(`"logoUrl" = NULL`);
    }
    if (g.gallery && g.gallery.some(u => u && u.startsWith('blob:'))) {
      const cleaned = g.gallery.filter(u => u && !u.startsWith('blob:'));
      updateParts.push(`gallery = $${paramIdx}`);
      params.push(cleaned);
      paramIdx++;
    }
    if (updateParts.length > 0) {
      params.push(g.id);
      await client.query(`UPDATE "GymAdmin" SET ${updateParts.join(', ')} WHERE id = $${paramIdx}`, params);
      fixedGyms++;
    }
  }
  console.log(`Fixed ${fixedGyms} gyms with blob URLs`);

  await client.end();
  console.log('Done!');
}

main().catch(err => { console.error(err); process.exit(1); });
