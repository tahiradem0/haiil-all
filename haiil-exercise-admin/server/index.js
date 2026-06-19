const express = require('express');
const cors = require('cors');
const session = require('express-session');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5001;

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Middleware
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Session
app.use(session({
    secret: process.env.SESSION_SECRET || 'haiil-exercise-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false,
        httpOnly: true,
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
        res.status(500).json({ error: err.message });
    }
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Start server
app.listen(PORT, () => {
    console.log(`\n🚀 Haiil Exercise Admin API running on http://localhost:${PORT}`);
    console.log(`📦 Upload directory: ${uploadsDir}\n`);
});
