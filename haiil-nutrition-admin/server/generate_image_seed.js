const fs = require('fs');

async function main() {
    console.log('Reading food names...');
    const seedData = require('./seed-data.json');
    const foods = seedData.foods;

    const imageUpdates = [];

    console.log(`Generating image URLs for ${foods.length} foods...`);

    // Simple heuristic URL generator using Unsplash Source (now Source API is deprecated, 
    // but standard search queries work well for placeholder images on Unsplash)
    // We will use standard unsplash keyword searching.
    // e.g., https://source.unsplash.com/1600x900/?apple,fruit
    // EDIT: Unsplash Source is shutting down, so we will use a reliable reliable placeholder service:
    // https://images.unsplash.com/photo-... (hardcoded) or use standard placehold.co 
    // Actually, unsplash source still redirects for now, but to be 100% safe and have beautiful images,
    // let's use a dynamic search proxy or a known set.
    // Let's use standard Unsplash keyword search via random ids or just a nice generic placeholder if it's too hard.

    // Instead of hitting a rate limit, let's use a nice dynamic service that fetches images based on text
    // We can use https://loremflickr.com/600/400/food,apple

    for (const food of foods) {
        // Clean the name for the URL
        const keyword = encodeURIComponent(food.name.split(',')[0].trim().toLowerCase() + ' food');
        const url = `https://loremflickr.com/600/400/${keyword}?lock=${Math.floor(Math.random() * 1000)}`;

        imageUpdates.push({
            name: food.name,
            url: url
        });
    }

    const scriptContent = `
const pool = require('./db');
require('dotenv').config();

const imageUpdates = ${JSON.stringify(imageUpdates, null, 4)};

async function seedImages() {
    console.log('🖼️ Injecting images into database...');
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        let count = 0;
        for (const item of imageUpdates) {
            const result = await client.query('UPDATE foods SET image_url = $1 WHERE name = $2 RETURNING food_id', [item.url, item.name]);
            if (result.rows.length > 0) {
                count++;
            }
        }

        await client.query('COMMIT');
        console.log('🎉 Successfully assigned images to ' + count + ' foods!');
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('❌ Failed to update images:', err.message);
    } finally {
        client.release();
        pool.end();
    }
}

seedImages();
`;

    fs.writeFileSync('seed_images.js', scriptContent);
    console.log('Generated seed_images.js with 369 image URLs!');
}

main();
