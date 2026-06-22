const express = require('express');
const cors = require('cors');
const session = require('express-session');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Middleware
const allowedOrigins = [
    process.env.FRONTEND_URL || 'http://localhost:5173',
    'http://localhost:3002'
].filter(Boolean);

app.set('trust proxy', 1); // Trust Render's proxy
app.use(cors({
    origin: function(origin, callback) {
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

// Session
const isProduction = process.env.NODE_ENV === 'production';
app.use(session({
    secret: process.env.SESSION_SECRET || 'haiil-secret',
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

// Public routes
app.use('/api/auth', authRoutes);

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
        res.status(500).json({ error: err.message });
    }
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('\n❌ EXPRESS ERROR MIDDLEWARE CAUGHT:', err);
    res.status(500).json({ error: err.message || 'Internal Server Error', stack: err.stack });
});

// Start server
app.listen(PORT, () => {
    console.log(`\n🚀 Haiil Nutrition Admin API running on http://localhost:${PORT}`);
    console.log(`📦 Upload directory: ${uploadsDir}\n`);
});
