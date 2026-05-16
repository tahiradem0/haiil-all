const fs = require('fs');
const path = require('path');

// Merge all 3 accurate data files
const D1 = require('./food-data-accurate');
const D2 = require('./food-data-accurate2');
const D3 = require('./food-data-accurate3');
const DB = { ...D1, ...D2, ...D3 };

const foods = [
    'Apple', 'Banana', 'Orange', 'Mandarin', 'Tangerine', 'Lemon', 'Lime', 'Grapefruit', 'Mango', 'Papaya', 'Pineapple', 'Watermelon', 'Cantaloupe', 'Honeydew', 'Avocado', 'Guava', 'Pomegranate', 'Grapes', 'Strawberry', 'Blueberry', 'Raspberry', 'Blackberry', 'Cherry', 'Peach', 'Pear', 'Plum', 'Apricot', 'Kiwi', 'Passion Fruit', 'Fig', 'Date', 'Coconut', 'Dragon Fruit', 'Lychee', 'Persimmon', 'Starfruit', 'Mulberry', 'Cranberry', 'Gooseberry', 'Jackfruit', 'Durian', 'Breadfruit', 'Longan', 'Rambutan', 'Sapodilla', 'Soursop', 'Tamarind', 'Ugli Fruit', 'Quince', 'Currant', 'Boysenberry', 'Cloudberry', 'Elderberry', 'Huckleberry', 'Mangosteen', 'Acerola', 'Jujube', 'Baobab Fruit', 'Kumquat',
    'Spinach', 'Kale', 'Lettuce', 'Cabbage', 'Red Cabbage', 'Broccoli', 'Cauliflower', 'Carrot', 'Beetroot', 'Radish', 'Tomato', 'Cucumber', 'Zucchini', 'Eggplant', 'Bell Pepper', 'Green Pepper', 'Red Pepper', 'Yellow Pepper', 'Onion', 'Garlic', 'Leek', 'Pumpkin', 'Sweet Potato', 'Potato', 'Green Beans', 'Peas', 'Corn', 'Okra', 'Turnip', 'Swiss Chard', 'Arugula', 'Endive', 'Fennel', 'Bok Choy', 'Napa Cabbage', 'Mustard Greens', 'Collard Greens', 'Watercress', 'Celery', 'Asparagus', 'Artichoke', 'Brussels Sprouts', 'Butternut Squash', 'Acorn Squash', 'Spaghetti Squash', 'Chayote', 'Kohlrabi', 'Parsnip', 'Rutabaga', 'Yam', 'Lotus Root', 'Taro', 'Cassava', 'Daikon', 'Snow Peas', 'Sugar Snap Peas', 'Edamame', 'Seaweed', 'Nori', 'Kelp', 'Wakame',
    'Oats', 'Steel Cut Oats', 'Rolled Oats', 'Brown Rice', 'White Rice', 'Wild Rice', 'Quinoa', 'Barley', 'Millet', 'Sorghum', 'Teff', 'Amaranth', 'Buckwheat', 'Farro', 'Spelt', 'Kamut', 'Bulgur', 'Whole Wheat', 'Whole Wheat Bread', 'Whole Grain Bread', 'Whole Grain Pasta', 'Whole Wheat Pasta', 'Cornmeal', 'Polenta',
    'Lentils', 'Red Lentils', 'Green Lentils', 'Brown Lentils', 'Black Lentils', 'Chickpeas', 'Kidney Beans', 'Black Beans', 'Pinto Beans', 'Navy Beans', 'Cannellini Beans', 'Lima Beans', 'Soybeans', 'Mung Beans', 'Adzuki Beans', 'Split Peas', 'Fava Beans', 'Butter Beans',
    'Chicken', 'Chicken Breast', 'Chicken Thigh', 'Turkey', 'Lean Beef', 'Beef Steak', 'Ground Beef', 'Lamb', 'Goat Meat', 'Fish', 'Salmon', 'Tuna', 'Sardines', 'Mackerel', 'Herring', 'Anchovies', 'Cod', 'Halibut', 'Tilapia', 'Trout', 'Snapper', 'Bass', 'Catfish', 'Shrimp', 'Crab', 'Lobster', 'Scallops', 'Egg', 'Boiled Egg', 'Fried Egg', 'Scrambled Egg', 'Poached Egg', 'Omelette',
    'Milk', 'Low Fat Milk', 'Skim Milk', 'Whole Milk', 'Goat Milk', 'Sheep Milk', 'Yogurt', 'Greek Yogurt', 'Kefir', 'Cheese', 'Mozzarella', 'Cheddar', 'Parmesan', 'Gouda', 'Feta', 'Cottage Cheese', 'Ricotta',
    'Almonds', 'Walnuts', 'Cashews', 'Pistachios', 'Peanuts', 'Hazelnuts', 'Macadamia Nuts', 'Brazil Nuts', 'Pecans', 'Pine Nuts',
    'Chia Seeds', 'Flax Seeds', 'Sunflower Seeds', 'Pumpkin Seeds', 'Sesame Seeds', 'Hemp Seeds', 'Poppy Seeds',
    'Olive Oil', 'Extra Virgin Olive Oil', 'Coconut Oil', 'Avocado Oil', 'Sesame Oil', 'Sunflower Oil', 'Canola Oil', 'Peanut Oil',
    'Honey', 'Maple Syrup', 'Molasses',
    'Pizza', 'Burger', 'Cheeseburger', 'Hamburger', 'Hot Dog', 'Fried Chicken', 'Chicken Nuggets', 'Chicken Wings', 'French Fries', 'Onion Rings', 'Grilled Sandwich', 'Club Sandwich', 'Chicken Sandwich', 'Beef Sandwich', 'Fish Sandwich', 'Sub Sandwich', 'Wrap', 'Chicken Wrap', 'Beef Wrap', 'Falafel Wrap', 'Shawarma', 'Chicken Shawarma', 'Beef Shawarma', 'Tacos', 'Burrito', 'Quesadilla', 'Nachos', 'Fried Rice', 'Chicken Fried Rice', 'Beef Fried Rice', 'Vegetable Fried Rice', 'Noodles', 'Chicken Noodles', 'Beef Noodles', 'Spaghetti', 'Lasagna', 'Mac and Cheese', 'Pasta Alfredo', 'Pasta Bolognese', 'Ramen', 'Pho', 'Pad Thai', 'Dumplings', 'Spring Rolls', 'Dim Sum',
    'Pancakes', 'Waffles', 'French Toast', 'Donut', 'Croissant', 'Muffin', 'Cupcake', 'Cake', 'Cheesecake', 'Brownies', 'Ice Cream', 'Chocolate',
    'Vegetable Soup', 'Chicken Soup', 'Tomato Soup', 'Pumpkin Soup', 'Mushroom Soup', 'Lentil Soup', 'Bean Soup',
    'Fruit Salad', 'Vegetable Salad', 'Greek Salad', 'Caesar Salad', 'Chicken Salad', 'Tuna Salad',
    'Grilled Chicken', 'Grilled Fish', 'Roasted Chicken', 'Roasted Vegetables', 'Steamed Vegetables', 'Baked Potatoes',
    'Injera', 'Doro Wat', 'Sega Wat', 'Key Wat', 'Alicha Wat', 'Misir Wat', 'Shiro Wat', 'Atkilt Wat', 'Gomen', 'Kitfo', 'Dulet', 'Tibs', 'Sega Tibs', 'Dere Tibs', 'Awaze Tibs', 'Firfir', 'Chechebsa', 'Genfo', 'Kinche', 'Fatira', 'Ambasha', 'Dabo', 'Kita', 'Himbasha', 'Siljo', 'Azifa', 'Beyaynetu', 'Kurt', 'Kikil', 'Tihlo', 'Shekla Tibs', 'Quanta Firfir', 'Gored Gored',
    'Green Tea', 'Black Tea', 'Herbal Tea', 'Coffee', 'Espresso', 'Cappuccino', 'Latte', 'Milk Tea',
    'Apple Juice', 'Orange Juice', 'Pomegranate Juice', 'Carrot Juice', 'Beet Juice', 'Mango Juice', 'Pineapple Juice', 'Smoothie', 'Banana Smoothie', 'Strawberry Smoothie', 'Mango Smoothie', 'Avocado Smoothie'
];

// Category classification
function getCategory(name) {
    const n = name.toLowerCase();
    const ethiopian = ['injera', 'wat', 'gomen', 'kitfo', 'dulet', 'tibs', 'firfir', 'chechebsa', 'genfo', 'kinche', 'fatira', 'ambasha', 'dabo', 'kita', 'himbasha', 'siljo', 'azifa', 'beyaynetu', 'kurt', 'kikil', 'tihlo', 'gored'];
    if (ethiopian.some(e => n.includes(e))) return { culture: 'ethiopian', is_recipe: true, type: 'cooked' };
    if (n.match(/salad|soup|smoothie|sandwich|wrap|burger|pizza|taco|pasta|noodle|lasagna|burrito|quesadilla|nacho|ramen|pho|pad thai|dumpling|spring roll|dim sum|shawarma|hot dog|fried rice|mac and cheese/))
        return { culture: 'global', is_recipe: true, type: 'cooked' };
    if (n.match(/juice$/) || n.match(/^(green|black|herbal|milk) tea$/) || n.match(/coffee|espresso|latte|cappuccino/))
        return { culture: 'global', is_recipe: false, type: 'beverage' };
    if (n.match(/cake|chocolate|cream|donut|muffin|brownie|pancake|waffle|french toast|croissant|cupcake/))
        return { culture: 'global', is_recipe: true, type: 'snack' };
    if (n.match(/almond|walnut|cashew|pistachio|peanut|hazelnut|macadamia|brazil nut|pecan|pine nut|seed/))
        return { culture: 'global', is_recipe: false, type: 'snack' };
    if (n.match(/grilled|roasted|baked|steamed|boiled|fried|scrambled|poached|omelette/))
        return { culture: 'global', is_recipe: false, type: 'cooked' };
    if (n.match(/oil$/)) return { culture: 'global', is_recipe: false, type: 'raw' };
    return { culture: 'global', is_recipe: false, type: 'raw' };
}

// Goal scores based on nutritional profile
function calcScores(d) {
    const [cal, p, c, f] = d;
    const isHighProtein = p > 15;
    const isLowCal = cal < 100;
    const isHighFiber = d[4] > 4;
    const isHighFat = f > 20;
    const isHighSugar = d[5] > 20;
    return {
        fat_loss_score: Math.min(0.95, Math.max(0.2, isLowCal ? 0.85 + (isHighProtein ? 0.1 : 0) : 0.7 - (cal > 400 ? 0.3 : cal > 200 ? 0.15 : 0) + (isHighFiber ? 0.1 : 0))),
        muscle_gain_score: Math.min(0.95, Math.max(0.3, isHighProtein ? 0.85 + (p > 25 ? 0.1 : 0) : 0.5 + (p > 5 ? 0.1 : 0))),
        endurance_score: Math.min(0.95, Math.max(0.3, c > 30 ? 0.8 : c > 15 ? 0.7 : 0.5 + (isHighFiber ? 0.1 : 0))),
        heart_health_score: Math.min(0.95, Math.max(0.2, 0.7 - (d[6] > 5 ? 0.2 : 0) + (isHighFiber ? 0.1 : 0) + (d[8] === 0 ? 0.1 : 0) - (isHighSugar ? 0.15 : 0))),
        diabetes_score: Math.min(0.95, Math.max(0.2, 0.7 - (isHighSugar ? 0.3 : 0) + (isHighFiber ? 0.15 : 0) + (isHighProtein ? 0.1 : 0) - (c > 50 ? 0.1 : 0)))
    };
}

// Quality metrics
function calcQuality(d, name) {
    const [cal, p, c, f, fib, sug] = d;
    const n = name.toLowerCase();
    // GI estimates by category
    let gi = 50;
    if (n.match(/oil|butter|fat/)) gi = 0;
    else if (p > 15 && c < 5) gi = 0;
    else if (n.match(/egg|chicken|beef|fish|salmon|tuna|shrimp|lamb|turkey/)) gi = 0;
    else if (n.match(/cheese|yogurt|milk/)) gi = 15;
    else if (n.match(/nut|seed|almond|walnut/)) gi = 0;
    else if (n.match(/lentil|bean|chickpea/)) gi = 30;
    else if (n.match(/oat|barley|quinoa/)) gi = 55;
    else if (n.match(/white rice|bread|pasta|spaghetti|noodle/)) gi = 70;
    else if (n.match(/watermelon|date|potato(?! sweet)|french fries/)) gi = 75;
    else if (n.match(/banana|mango|grape|pineapple/)) gi = 55;
    else if (n.match(/apple|orange|pear|peach|plum|berry|cherry|kiwi|avocado/)) gi = 35;
    else if (n.match(/spinach|kale|lettuce|broccoli|tomato|cucumber|celery/)) gi = 15;
    else if (n.match(/donut|cake|cookie|brownie|chocolate|candy/)) gi = 70;
    else if (n.match(/sweet potato|pumpkin|carrot|corn/)) gi = 55;
    else if (n.match(/tea|coffee/)) gi = 0;
    else if (n.match(/juice/)) gi = 50;
    const gl = Math.round((gi * c) / 100);
    return {
        glycemic_index: gi,
        glycemic_load: gl,
        satiety_score: Number(Math.min(0.95, 0.4 + (p > 10 ? 0.2 : 0) + (fib > 3 ? 0.15 : 0) + (f > 5 ? 0.1 : 0) + (cal > 100 ? 0.05 : 0.1)).toFixed(2)),
        inflammation_score: Number((-0.1 + (n.match(/berry|spinach|kale|broccoli|salmon|walnut|turmeric|tea/) ? -0.3 : 0) + (n.match(/pizza|burger|frie|donut|process/) ? 0.3 : 0)).toFixed(2)),
        nutrient_density_score: Number(Math.min(0.95, 0.3 + (d[11] > 50 ? 0.1 : 0) + (d[12] > 2 ? 0.1 : 0) + (d[10] > 100 ? 0.1 : 0) + (d[16] > 50 ? 0.1 : 0) + (d[17] > 10 ? 0.1 : 0) + (fib > 3 ? 0.1 : 0) + (p > 10 ? 0.1 : 0)).toFixed(2)),
        protein_quality_score: Number(Math.min(1.0, p > 20 ? 0.95 : p > 10 ? 0.8 : p > 5 ? 0.65 : 0.4 + (n.match(/egg|milk|yogurt|whey/) ? 0.1 : 0)).toFixed(2))
    };
}

// Portions
function getPortions(name) {
    const n = name.toLowerCase();
    const base = [{ portion_name: '100g serving', grams_equivalent: 100, is_default: true }];
    if (n.match(/apple|pear|peach|plum|apricot|kiwi|fig|quince|persimmon/)) base.push({ portion_name: '1 medium', grams_equivalent: 182 });
    else if (n.match(/banana/)) base.push({ portion_name: '1 medium banana', grams_equivalent: 118 });
    else if (n.match(/orange|mandarin|tangerine|grapefruit/)) base.push({ portion_name: '1 medium', grams_equivalent: 131 });
    else if (n.match(/mango/)) base.push({ portion_name: '1 whole mango', grams_equivalent: 200 });
    else if (n.match(/avocado/)) base.push({ portion_name: '1 medium avocado', grams_equivalent: 150 });
    else if (n === 'egg' || n.match(/boiled egg|fried egg|scrambled egg|poached egg/)) base.push({ portion_name: '1 large egg', grams_equivalent: 50 });
    else if (n.match(/chicken breast/)) base.push({ portion_name: '1 breast', grams_equivalent: 172 });
    else if (n.match(/rice|oat|quinoa|lentil|bean|chickpea|pea/)) base.push({ portion_name: '1 cup cooked', grams_equivalent: 185 });
    else if (n.match(/bread/)) base.push({ portion_name: '1 slice', grams_equivalent: 30 });
    else if (n.match(/almond|walnut|cashew|pistachio|peanut|hazelnut|pecan/)) base.push({ portion_name: '1 oz (~28g)', grams_equivalent: 28 });
    else if (n.match(/seed/)) base.push({ portion_name: '1 tbsp', grams_equivalent: 10 });
    else if (n.match(/oil/)) base.push({ portion_name: '1 tbsp', grams_equivalent: 14 });
    else if (n.match(/milk|juice|smoothie|kefir/)) base.push({ portion_name: '1 cup (240ml)', grams_equivalent: 245 });
    else if (n.match(/yogurt/)) base.push({ portion_name: '1 container (170g)', grams_equivalent: 170 });
    else if (n.match(/cheese/) && !n.match(/cottage/)) base.push({ portion_name: '1 oz slice', grams_equivalent: 28 });
    else if (n.match(/pizza/)) base.push({ portion_name: '1 slice', grams_equivalent: 107 });
    else if (n.match(/burger|sandwich|wrap|shawarma/)) base.push({ portion_name: '1 serving', grams_equivalent: 200 });
    else if (n.match(/injera/)) base.push({ portion_name: '1 roll', grams_equivalent: 120 });
    else if (n.match(/wat/)) base.push({ portion_name: '1 cup', grams_equivalent: 240 });
    else if (n.match(/soup/)) base.push({ portion_name: '1 bowl (250ml)', grams_equivalent: 250 });
    else if (n.match(/tea|coffee|espresso|cappuccino|latte/)) base.push({ portion_name: '1 cup (240ml)', grams_equivalent: 240 });
    else if (n.match(/honey|syrup|molasses/)) base.push({ portion_name: '1 tbsp', grams_equivalent: 21 });
    else base.push({ portion_name: '1 serving', grams_equivalent: 150 });
    return base;
}

// Descriptions
function getDescription(name) {
    const n = name.toLowerCase();
    const descs = {
        'apple': 'Crisp, fiber-rich fruit with antioxidants. Low in calories, great for snacking.',
        'banana': 'Potassium-rich fruit providing quick energy. Excellent source of vitamin B6.',
        'orange': 'Citrus fruit packed with vitamin C and immune-boosting antioxidants.',
        'avocado': 'Nutrient-dense fruit high in heart-healthy monounsaturated fats and potassium.',
        'spinach': 'Iron-rich leafy green loaded with vitamins A, C, K and folate.',
        'kale': 'Superfood leafy green with exceptional vitamin K, A, and C content.',
        'broccoli': 'Cruciferous vegetable rich in fiber, vitamins C and K, and cancer-fighting compounds.',
        'chicken breast': 'Lean protein source ideal for muscle building and weight management.',
        'salmon': 'Fatty fish rich in omega-3 DHA/EPA, vitamin D, and high-quality protein.',
        'egg': 'Complete protein source with all essential amino acids, rich in choline and B12.',
        'brown rice': 'Whole grain providing sustained energy, fiber, magnesium, and B vitamins.',
        'quinoa': 'Complete plant protein grain with all 9 essential amino acids.',
        'lentils': 'Plant-based protein powerhouse loaded with iron, folate, and fiber.',
        'chickpeas': 'Versatile legume high in protein, fiber, and essential minerals.',
        'almonds': 'Nutrient-dense tree nut high in vitamin E, magnesium, and healthy fats.',
        'olive oil': 'Heart-healthy monounsaturated fat with anti-inflammatory polyphenols.',
        'greek yogurt': 'High-protein dairy with probiotics for gut health and calcium.',
        'oats': 'Whole grain rich in beta-glucan fiber that helps lower cholesterol.',
        'sweet potato': 'Beta-carotene-rich root vegetable with complex carbs and fiber.',
        'injera': 'Traditional Ethiopian sourdough flatbread made from iron-rich teff flour.',
        'doro wat': 'Ethiopian spiced chicken stew with berbere, rich in protein and iron.',
        'shiro wat': 'Ethiopian chickpea flour stew, excellent plant-based protein source.',
        'kitfo': 'Ethiopian seasoned minced raw beef, high in protein and iron.',
        'green tea': 'Antioxidant-rich beverage with catechins. Nearly zero calories.',
        'coffee': 'Stimulating beverage with antioxidants. Nearly zero calories when black.',
    };
    if (descs[n]) return descs[n];
    return `${name} — per 100g nutritional profile from USDA FoodData Central.`;
}

// TheMealDB image mapping for common ingredients
function getImageUrl(name) {
    const slug = name.replace(/ /g, '_');
    // TheMealDB has images for many ingredients
    const mealdb = `https://www.themealdb.com/images/ingredients/${encodeURIComponent(name)}.png`;
    return mealdb;
}

// Build seed data
const seedFoods = [];
let missing = 0;
for (const name of foods) {
    const d = DB[name];
    if (!d) { console.warn(`WARNING: No data for "${name}", using fallback`); missing++; continue; }
    const cat = getCategory(name);
    seedFoods.push({
        name,
        scientific_name: '',
        description: getDescription(name),
        food_culture: cat.culture,
        food_type: cat.type,
        is_recipe: cat.is_recipe,
        macronutrients: {
            calories_kcal: d[0], protein_g: d[1], carbs_g: d[2], fat_g: d[3],
            fiber_g: d[4], sugar_g: d[5], saturated_fat_g: d[6], trans_fat_g: d[7], cholesterol_mg: d[8]
        },
        micronutrients: {
            sodium_mg: d[9], potassium_mg: d[10], calcium_mg: d[11], iron_mg: d[12],
            magnesium_mg: d[13], zinc_mg: d[14], phosphorus_mg: d[15],
            vitamin_a_mcg: d[16], vitamin_c_mg: d[17], vitamin_d_iu: d[18], vitamin_b12_mcg: d[19], folate_mcg: d[20]
        },
        portions: getPortions(name),
        goal_scores: calcScores(d),
        quality_metrics: calcQuality(d, name)
    });
}

// Write seed-data.json
fs.writeFileSync(path.join(__dirname, 'seed-data.json'), JSON.stringify({ foods: seedFoods }, null, 2));
console.log(`✅ Generated seed-data.json with ${seedFoods.length} foods (${missing} missing)`);

// Write seed_images.js
const imageUpdates = seedFoods.map(f => ({ name: f.name, url: getImageUrl(f.name) }));
const imgScript = `const pool = require('./db');
require('dotenv').config();

const imageUpdates = ${JSON.stringify(imageUpdates, null, 4)};

async function seedImages() {
    console.log('🖼️ Updating images for ' + imageUpdates.length + ' foods...');
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        let count = 0;
        for (const item of imageUpdates) {
            const result = await client.query('UPDATE foods SET image_url = $1 WHERE name = $2 RETURNING food_id', [item.url, item.name]);
            if (result.rows.length > 0) count++;
        }
        await client.query('COMMIT');
        console.log('🎉 Successfully assigned images to ' + count + ' foods!');
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('❌ Failed:', err.message);
    } finally {
        client.release();
        pool.end();
    }
}
seedImages();
`;
fs.writeFileSync(path.join(__dirname, 'seed_images.js'), imgScript);
console.log('✅ Generated seed_images.js');
