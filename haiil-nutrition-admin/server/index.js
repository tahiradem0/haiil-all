const express = require('express');
const cors = require('cors');
const session = require('express-session');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const { assertProductionConfig } = require('./env-check');
assertProductionConfig();

const app = express();
app.disable('x-powered-by');
const PORT = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Middleware
const configuredOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter((o) => o && o !== '*');

const allowedOrigins = Array.from(
    new Set([
        process.env.FRONTEND_URL || 'http://localhost:5173',
        ...(!isProduction ? ['http://localhost:3002', 'http://localhost:3006'] : []),
        ...configuredOrigins,
    ].filter(Boolean))
);

app.set('trust proxy', 1);
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (isProduction) {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
});

app.use(cors({
    origin: function (origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

const sessionSecret = process.env.SESSION_SECRET;
if (isProduction && !sessionSecret) {
    throw new Error('SESSION_SECRET is required in production.');
}

app.use(session({
    secret: sessionSecret || crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: isProduction,
        httpOnly: true,
        sameSite: isProduction ? 'none' : 'lax',
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Serve uploaded files
app.use('/uploads', express.static(uploadsDir));

// Import middleware
const { requireAuth } = require('./middleware/auth');

// Import routes
const authRoutes = require('./routes/auth');
const foodsRoutes = require('./routes/foods');
const categoriesRoutes = require('./routes/categories');
const recipesRoutes = require('./routes/recipes');
const safetyRoutes = require('./routes/safety');
const interactionsRoutes = require('./routes/interactions');
const substitutionsRoutes = require('./routes/substitutions');
const mealsRoutes = require('./routes/meals');
const regionalRoutes = require('./routes/regional');
const combosRoutes = require('./routes/combos');
const aiRoutes = require('./routes/ai');
const algorithmRoutes = require('./routes/algorithm');
const { startScheduler } = require('./services/scheduler');

// Public routes
app.use('/api/auth', authRoutes);

// Health check
app.get('/api/health', async (req, res) => {
    try {
        const pool = require('./db');
        await pool.query('SELECT 1');
        res.json({ status: 'ok', database: 'up', timestamp: new Date().toISOString() });
    } catch {
        res.status(503).json({ status: 'degraded', database: 'down', timestamp: new Date().toISOString() });
    }
});

// Protected routes
app.use('/api/foods', requireAuth, foodsRoutes);
app.use('/api/categories', requireAuth, categoriesRoutes);
app.use('/api/recipes', requireAuth, recipesRoutes);
app.use('/api/safety', requireAuth, safetyRoutes);
app.use('/api/interactions', requireAuth, interactionsRoutes);
app.use('/api/substitutions', requireAuth, substitutionsRoutes);
app.use('/api/meals', requireAuth, mealsRoutes);
app.use('/api/regional', requireAuth, regionalRoutes);
app.use('/api/combos', requireAuth, combosRoutes);
app.use('/api/ai', requireAuth, aiRoutes);
app.use('/api/algorithm', requireAuth, algorithmRoutes);

// Dashboard stats endpoint
app.get('/api/dashboard/stats', requireAuth, async (req, res) => {
    const pool = require('./db');
    try {
        const [foods, categories, recipes, allergens, tags, mealTypes] = await Promise.all([
            pool.query('SELECT COUNT(*) FROM foods'),
            pool.query('SELECT COUNT(*) FROM food_categories'),
            pool.query('SELECT COUNT(*) FROM foods WHERE is_recipe = true'),
            pool.query('SELECT COUNT(*) FROM allergens'),
            pool.query('SELECT COUNT(*) FROM food_tags'),
            pool.query('SELECT COUNT(*) FROM meal_types')
        ]);

        const recentFoods = await pool.query(`
            SELECT food_id, name, food_type, image_url, created_at
            FROM foods ORDER BY created_at DESC LIMIT 5
        `);

        const foodsByType = await pool.query(`
            SELECT food_type, COUNT(*) as count 
            FROM foods GROUP BY food_type
        `);

        const topProtein = await pool.query(`
            SELECT f.name, m.protein_g 
            FROM foods f 
            JOIN food_macronutrients m ON f.food_id = m.food_id 
            ORDER BY m.protein_g DESC LIMIT 5
        `);

        res.json({
            totalFoods: parseInt(foods.rows[0].count),
            totalCategories: parseInt(categories.rows[0].count),
            totalRecipes: parseInt(recipes.rows[0].count),
            totalAllergens: parseInt(allergens.rows[0].count),
            totalTags: parseInt(tags.rows[0].count),
            totalMealTypes: parseInt(mealTypes.rows[0].count),
            recentFoods: recentFoods.rows,
            foodsByType: foodsByType.rows,
            topProtein: topProtein.rows
        });
    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Internal Server Error' : err.message });
    }
});

// Advanced Analytics endpoint
app.get('/api/dashboard/analytics', requireAuth, async (req, res) => {
    const pool = require('./db');
    try {
        const [
            foods, recipes,
            macroAverages, topProtein,
            topCalories, dataCompleteness,
            cultures, categories
        ] = await Promise.all([
            pool.query('SELECT COUNT(*) FROM foods'),
            pool.query('SELECT COUNT(*) FROM foods WHERE is_recipe = true'),
            pool.query(`
                SELECT 
                    ROUND(AVG(protein_g)::numeric, 1) as avg_protein,
                    ROUND(AVG(carbs_g)::numeric, 1) as avg_carbs,
                    ROUND(AVG(fat_g)::numeric, 1) as avg_fat
                FROM food_macronutrients
            `),
            pool.query(`
                SELECT f.name, m.protein_g, m.calories_kcal
                FROM foods f 
                JOIN food_macronutrients m ON f.food_id = m.food_id 
                ORDER BY m.protein_g DESC LIMIT 10
            `),
            pool.query(`
                SELECT f.name, m.calories_kcal, m.protein_g
                FROM foods f 
                JOIN food_macronutrients m ON f.food_id = m.food_id 
                ORDER BY m.calories_kcal DESC LIMIT 10
            `),
            pool.query(`
                SELECT 
                    COUNT(f.food_id) as total,
                    COUNT(m.food_id) as has_macros,
                    COUNT(mi.food_id) as has_micros
                FROM foods f
                LEFT JOIN food_macronutrients m ON f.food_id = m.food_id
                LEFT JOIN food_micronutrients mi ON f.food_id = mi.food_id
            `),
            pool.query(`
                SELECT food_culture, COUNT(*) as count 
                FROM foods GROUP BY food_culture
            `),
            pool.query(`
                SELECT c.name, COUNT(f.food_id) as count
                FROM food_categories c
                LEFT JOIN foods f ON c.category_id = f.category_id
                GROUP BY c.name
                ORDER BY count DESC
            `)
        ]);

        res.json({
            overview: {
                totalFoods: parseInt(foods.rows[0].count),
                totalRecipes: parseInt(recipes.rows[0].count)
            },
            macroAverages: macroAverages.rows[0] || { avg_protein: 0, avg_carbs: 0, avg_fat: 0 },
            topProtein: topProtein.rows,
            topCalories: topCalories.rows,
            dataCompleteness: dataCompleteness.rows[0] || { total: 0, has_macros: 0, has_micros: 0 },
            cultures: cultures.rows,
            categories: categories.rows
        });
    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Internal Server Error' : err.message });
    }
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('❌ EXPRESS ERROR:', err);
    const payload = { error: isProduction ? 'Internal Server Error' : (err.message || 'Internal Server Error') };
    if (!isProduction) {
        payload.stack = err.stack;
    }
    res.status(err.status || 500).json(payload);
});

// Start server
const server = app.listen(PORT, () => {
    console.log(`\n🚀 Haiil Nutrition Admin API running on http://localhost:${PORT}`);
    console.log(`📦 Upload directory: ${uploadsDir}\n`);

    startScheduler();
});

server.on('error', (error) => {
    console.error('❌ Failed to start Nutrition Admin API:', error);
    process.exit(1);
});

function shutdown(signal) {
    console.log(`\nReceived ${signal}. Shutting down Nutrition Admin API...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
