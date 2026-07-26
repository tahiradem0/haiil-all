const fs = require('fs');
const path = require('path');
const pool = require('./db');

async function seedDatabase() {
    const filePath = path.join('c:', 'Tahir', 'haiil', 'nutrition-science', '15-complete-food-database.md');
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n');

    let currentCategoryName = '';
    let categoryIdMap = {};
    let currentCulture = 'ethiopian';

    console.log('🔄 Starting to parse and seed 15-complete-food-database.md...');
    
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        for (let line of lines) {
            line = line.trim();
            if (line.startsWith('## ') && !line.includes('APPENDIX') && !line.includes('TABLE OF CONTENTS') && !line.includes('REFERENCES')) {
                currentCategoryName = line.replace('## ', '').replace(/^\d+\.\s*/, '').trim();
                
                if (currentCategoryName.includes('International Foods')) {
                    currentCulture = 'global';
                } else {
                    currentCulture = 'ethiopian';
                }
                
                // Insert category
                const catResult = await client.query(`
                    INSERT INTO food_categories (name, level)
                    VALUES ($1, 1)
                    RETURNING category_id
                `, [currentCategoryName]);
                
                categoryIdMap[currentCategoryName] = catResult.rows[0].category_id;
            }
            
            if (line.startsWith('|') && !line.includes('---') && !line.includes('| # |')) {
                const parts = line.split('|').map(p => p.trim());
                if (parts.length > 2 && /^\d+$/.test(parts[1])) {
                    const id = parts[1];
                    const col1 = parts[2]; // Usually Amharic Name
                    const col2 = parts[3]; // Usually English Name
                    let col3 = parts.length > 5 ? parts[4] : null; 
                    let col4 = parts.length > 6 ? parts[5] : parts.length === 6 ? parts[4] : null;

                    let name = col2;
                    if (!name || name === '—') name = col1;
                    let finalName = `${name} - ${col1}`;

                    // Handle "Prepared International Dishes" which only has 4 columns (length 6)
                    if (currentCategoryName === 'International Foods Commonly Eaten in Ethiopia' && parts.length === 6) {
                        finalName = col1; // e.g. ፒዛ (Pizza)
                        col3 = col2;      // Description
                        col4 = parts[4];  // Common in Ethiopia
                    }

                    let scientificName = null;
                    if (col3 && (col3.startsWith('*') || col3.match(/^[A-Z][a-z]+ /))) {
                        scientificName = col3.replace(/\*/g, '').replace(/—/g, '').trim();
                        if (scientificName === '') scientificName = null;
                    } else if (col3) {
                        col4 = (col3 + '. ' + (col4 || '')).trim();
                    }

                    let description = col4 || '';
                    
                    let foodType = 'raw';
                    if (currentCategoryName.includes('Beverages')) foodType = 'beverage';
                    if (currentCategoryName.includes('Prepared Dishes') || currentCategoryName.includes('International Foods')) foodType = 'cooked';
                    if (currentCategoryName.includes('Dairy') || currentCategoryName.includes('Oils')) foodType = 'raw'; // Defaulting

                    const categoryId = categoryIdMap[currentCategoryName] || null;

                    await client.query(`
                        INSERT INTO foods (name, scientific_name, description, food_culture, food_type, category_id)
                        VALUES ($1, $2, $3, $4, $5, $6)
                    `, [finalName, scientificName, description, currentCulture, foodType, categoryId]);
                    
                    console.log(`Inserted: ${finalName}`);
                }
            }
        }
        
        await client.query('COMMIT');
        console.log('✅ Seeding complete!');
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('❌ Error during seeding:', err);
    } finally {
        client.release();
        pool.end();
    }
}

seedDatabase();
