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
const PORT = process.env.PORT || 5001;
const isProduction = process.env.NODE_ENV === 'production';

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

const configuredOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter((o) => o && o !== '*');

const allowedOrigins = Array.from(
    new Set([
        process.env.FRONTEND_URL || 'http://localhost:5173',
        ...(!isProduction ? ['http://localhost:3003'] : []),
        ...configuredOrigins,
    ].filter(Boolean))
);

// Middleware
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

// Session
app.use(session({
    secret: sessionSecret || crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: isProduction,
        httpOnly: true,
        sameSite: isProduction ? 'none' : 'lax',
        maxAge: 24 * 60 * 60 * 1000
    }
}));

// Serve uploaded files
app.use('/uploads', express.static(uploadsDir));

// Import middleware
const { requireAuth } = require('./middleware/auth');

// Import routes
const authRoutes = require('./routes/auth');
const exercisesRoutes = require('./routes/exercises');
const categoriesRoutes = require('./routes/categories');

// Public routes
app.use('/api/auth', authRoutes);

// Protected routes
app.use('/api/exercises', requireAuth, exercisesRoutes);
app.use('/api/exercise-categories', requireAuth, categoriesRoutes);

// Dashboard stats endpoint
app.get('/api/dashboard/stats', requireAuth, async (req, res) => {
    const pool = require('./db');
    try {
        const [exercises, categories, bodyweight, equipment] = await Promise.all([
            pool.query('SELECT COUNT(*) FROM exercises'),
            pool.query('SELECT COUNT(*) FROM exercise_categories'),
            pool.query('SELECT COUNT(*) FROM exercises WHERE has_equipment = false'),
            pool.query('SELECT COUNT(*) FROM exercises WHERE has_equipment = true'),
        ]);

        const recentExercises = await pool.query(`
            SELECT e.exercise_id, e.name, e.tracking_type, e.effectiveness_score, e.created_at, c.name as category_name, c.icon as category_icon,
                (SELECT media_url FROM exercise_media em WHERE em.exercise_id = e.exercise_id AND em.media_type = 'image' ORDER BY em.sort_order LIMIT 1) as thumbnail_url
            FROM exercises e
            LEFT JOIN exercise_categories c ON e.category_id = c.category_id
            ORDER BY e.created_at DESC LIMIT 5
        `);

        const exercisesByCategory = await pool.query(`
            SELECT c.name as category_name, c.icon, COUNT(e.exercise_id) as count
            FROM exercise_categories c
            LEFT JOIN exercises e ON c.category_id = e.category_id
            GROUP BY c.category_id, c.name, c.icon
            ORDER BY count DESC
        `);

        const topEffectiveness = await pool.query(`
            SELECT name, effectiveness_score
            FROM exercises
            ORDER BY effectiveness_score DESC LIMIT 5
        `);

        res.json({
            totalExercises: parseInt(exercises.rows[0].count),
            totalCategories: parseInt(categories.rows[0].count),
            totalBodyweight: parseInt(bodyweight.rows[0].count),
            totalEquipment: parseInt(equipment.rows[0].count),
            recentExercises: recentExercises.rows,
            exercisesByCategory: exercisesByCategory.rows,
            topEffectiveness: topEffectiveness.rows
        });
    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Internal Server Error' : err.message });
    }
});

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

// Start server
const server = app.listen(PORT, () => {
    console.log(`\n🚀 Haiil Exercise Admin API running on http://localhost:${PORT}`);
    console.log(`📦 Upload directory: ${uploadsDir}\n`);
});

server.on('error', (error) => {
    console.error('❌ Failed to start Exercise Admin API:', error);
    process.exit(1);
});

function shutdown(signal) {
    console.log(`\nReceived ${signal}. Shutting down Exercise Admin API...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
