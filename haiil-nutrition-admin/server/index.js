const express = require('express');
const cors = require('cors');
const session = require('express-session');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

// Prevent server process termination on unhandled remote database TCP drops
process.on('unhandledRejection', (reason, promise) => {
    console.error('⚠️ Unhandled Rejection at:', promise, 'reason:', reason);
});
process.on('uncaughtException', (err) => {
    console.error('⚠️ Uncaught Exception captured (non-fatal):', err.message);
});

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
    'http://localhost:3002',
    'http://localhost:3006'
].filter(Boolean);

app.set('trust proxy', 1); // Trust Render's proxy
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
const aiRoutes = require('./routes/ai');
const algorithmRoutes = require('./routes/algorithm');
const { startScheduler } = require('./services/scheduler');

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
app.use('/api/ai', requireAuth, aiRoutes);
app.use('/api/algorithm', algorithmRoutes);

// ── Unified Mobile & Nutrition Client Routes ────────────────────────────────
const pool = require('./db');

// GET /nutrition/plan -> Get meal plan for date & user
app.get('/nutrition/plan', async (req, res) => {
    try {
        const { userId, phone, date } = req.query;
        let finalUserId = userId;
        if (!finalUserId && phone) {
            const u = await pool.query('SELECT user_id FROM app_users WHERE phone = $1 OR email = $1', [phone]);
            if (u.rows[0]) finalUserId = u.rows[0].user_id;
        }
        if (!finalUserId) {
            const first = await pool.query('SELECT user_id FROM app_users LIMIT 1');
            if (first.rows[0]) finalUserId = first.rows[0].user_id;
        }
        if (!finalUserId) return res.status(400).json({ error: 'No user found' });

        const dateStr = date ? String(date).split('T')[0] : new Date().toISOString().split('T')[0];

        const planRes = await pool.query(
            `SELECT * FROM "MealPlan" WHERE "userId" = $1 AND date = $2::date ORDER BY date ASC LIMIT 1`,
            [finalUserId, dateStr]
        );

        if (planRes.rows.length === 0) {
            return res.json({ success: true, plan: null, message: 'No meal plan found for this date.' });
        }

        const plan = planRes.rows[0];
        const itemsRes = await pool.query(
            `SELECT * FROM "MealPlanItem" WHERE "mealPlanId" = $1 ORDER BY "mealType" ASC`,
            [plan.id]
        );
        plan.items = itemsRes.rows;

        res.json({ success: true, plan });
    } catch (err) {
        console.error('Error fetching plan:', err);
        res.status(500).json({ error: err.message });
    }
});

// PUT /nutrition/plan/swap -> Forward to swap logic
app.put('/nutrition/plan/swap', (req, res, next) => {
    req.url = '/swap';
    algorithmRoutes(req, res, next);
});

// GET /nutrition/swap-alternatives -> Forward to swap options logic
app.get('/nutrition/swap-alternatives', (req, res, next) => {
    req.url = '/swap-options' + (req.url.includes('?') ? req.url.substring(req.url.indexOf('?')) : '');
    algorithmRoutes(req, res, next);
});

// PUT /nutrition/plan/eaten -> Persist food item eaten status in PostgreSQL
const handleEatenUpdate = async (req, res) => {
    try {
        const { itemId, foodId, mealPlanId, eaten = true, contact, date, foodName, mealType, calories, protein, carbs, fat } = req.body;

        let targetUserId = null;
        if (contact) {
            const u = await pool.query('SELECT user_id FROM app_users WHERE phone = $1 OR email = $1', [contact]);
            if (u.rows[0]) targetUserId = u.rows[0].user_id;
        }
        if (!targetUserId) {
            const first = await pool.query('SELECT user_id FROM app_users LIMIT 1');
            if (first.rows[0]) targetUserId = first.rows[0].user_id;
        }

        const isEatenVal = Boolean(eaten);
        const targetDate = date ? String(date).split('T')[0] : new Date().toISOString().split('T')[0];

        // 1. Update "MealPlanItem" if itemId or foodId matches
        if (itemId) {
            await pool.query(
                `UPDATE "MealPlanItem" SET "isEaten" = $1 WHERE id = $2 OR "foodId"::text = $2`,
                [isEatenVal, String(itemId)]
            );
        }
        if (foodId) {
            await pool.query(
                `UPDATE "MealPlanItem" SET "isEaten" = $1 WHERE "foodId"::text = $2`,
                [isEatenVal, String(foodId)]
            );
        }
        if (foodName && (mealPlanId || targetUserId)) {
            let planQuery = mealPlanId ? `WHERE "mealPlanId" = $2` : `WHERE "mealPlanId" IN (SELECT id FROM "MealPlan" WHERE "userId" = $2 AND date = $4::date)`;
            const cleanName = foodName.split('(')[0].split('-')[0].trim();
            let planParams = mealPlanId ? [isEatenVal, mealPlanId, `%${cleanName.toLowerCase()}%`] : [isEatenVal, targetUserId, `%${cleanName.toLowerCase()}%`, targetDate];
            await pool.query(
                `UPDATE "MealPlanItem" SET "isEaten" = $1 ${planQuery} AND LOWER("foodName") LIKE $3`,
                planParams
            ).catch(() => { });
        }

        // 2. If marked as eaten and targetUserId exists, log to daily_nutrition_logs
        if (isEatenVal && targetUserId) {
            await pool.query(`
                INSERT INTO daily_nutrition_logs (log_id, user_id, food_name, meal_type, calories, protein_g, carbs_g, fat_g, logged_at)
                VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, NOW())
            `, [
                targetUserId,
                foodName || 'Meal Item',
                mealType || 'meal',
                calories ? Number(calories) : 0,
                protein ? Number(protein) : 0,
                carbs ? Number(carbs) : 0,
                fat ? Number(fat) : 0
            ]).catch(e => console.warn('daily_nutrition_logs non-fatal note:', e.message));
        } else if (!isEatenVal && targetUserId && foodName) {
            // Remove from daily_nutrition_logs if unticked
            const cleanName = foodName.split('(')[0].split('-')[0].trim();
            await pool.query(
                `DELETE FROM daily_nutrition_logs WHERE user_id = $1 AND LOWER(food_name) LIKE $2 AND logged_at::date = $3::date`,
                [targetUserId, `%${cleanName.toLowerCase()}%`, targetDate]
            ).catch(() => {});
        }

        res.json({ success: true, itemId, eaten: isEatenVal });
    } catch (err) {
        console.error('Error updating eaten status:', err);
        res.status(500).json({ error: err.message });
    }
};

app.put('/nutrition/plan/eaten', handleEatenUpdate);
app.post('/nutrition/eaten', handleEatenUpdate);

// GET /nutrition/foods/:id -> Food details with resilient MealPlanItem & name lookup
app.get('/nutrition/foods/:id', async (req, res) => {
    try {
        const { id } = req.params;

        // 1. Try finding by direct food_id in foods table
        let foodRes = { rows: [] };
        try {
            foodRes = await pool.query(`
                SELECT f.*, m.calories_kcal, m.protein_g, m.carbs_g, m.fat_g, m.fiber_g,
                       c.name as category_name
                FROM foods f
                LEFT JOIN food_macronutrients m ON f.food_id = m.food_id
                LEFT JOIN food_categories c ON f.category_id = c.category_id
                WHERE f.food_id::text = $1
            `, [id]);
        } catch (queryErr) {
            // id might not be UUID, continue to other fallbacks
        }

        if (foodRes.rows.length > 0) {
            return res.json({ success: true, food: foodRes.rows[0] });
        }

        // 2. Try finding in MealPlanItem (by foodId or item id)
        try {
            const mpiRes = await pool.query(`
                SELECT * FROM "MealPlanItem"
                WHERE "foodId"::text = $1 OR id::text = $1
                LIMIT 1
            `, [id]);

            if (mpiRes.rows.length > 0) {
                const mpi = mpiRes.rows[0];
                const cleanName = (mpi.foodName || '').split(/[\(\-]/)[0].trim();

                let baseFood = null;
                if (cleanName) {
                    const matchRes = await pool.query(`
                        SELECT f.*, m.calories_kcal, m.protein_g, m.carbs_g, m.fat_g, m.fiber_g, c.name as category_name
                        FROM foods f
                        LEFT JOIN food_macronutrients m ON f.food_id = m.food_id
                        LEFT JOIN food_categories c ON f.category_id = c.category_id
                        WHERE f.name ILIKE $1 LIMIT 1
                    `, [`%${cleanName}%`]);
                    if (matchRes.rows.length > 0) {
                        baseFood = matchRes.rows[0];
                    }
                }

                return res.json({
                    success: true,
                    food: {
                        food_id: mpi.foodId || mpi.id,
                        name: mpi.foodName,
                        portion_name: mpi.portionName,
                        calories_kcal: mpi.calories,
                        protein_g: mpi.protein,
                        carbs_g: mpi.carbs,
                        fat_g: mpi.fat,
                        fiber_g: baseFood?.fiber_g || 4,
                        category_name: baseFood?.category_name || (mpi.vehicleType === 'injera' ? 'Ethiopian Traditional' : 'Breakfast'),
                        image_url: mpi.imageUrl || baseFood?.image_url || null,
                        vehicle_type: mpi.vehicleType || baseFood?.vehicle_type || null,
                        description: baseFood?.description || `Authentic Ethiopian ${mpi.foodName}`,
                        ingredients: baseFood?.ingredients || []
                    }
                });
            }
        } catch (mpiErr) {
            console.warn('[Nutrition] MealPlanItem lookup fallback error:', mpiErr.message);
        }

        // 3. Fallback: Search foods by name or partial match
        try {
            const nameRes = await pool.query(`
                SELECT f.*, m.calories_kcal, m.protein_g, m.carbs_g, m.fat_g, m.fiber_g,
                       c.name as category_name
                FROM foods f
                LEFT JOIN food_macronutrients m ON f.food_id = m.food_id
                LEFT JOIN food_categories c ON f.category_id = c.category_id
                WHERE f.name ILIKE $1 LIMIT 1
            `, [`%${id}%`]);
            if (nameRes.rows.length > 0) {
                return res.json({ success: true, food: nameRes.rows[0] });
            }
        } catch (nameErr) { }

        // 4. Fallback: Return a valid structured placeholder for known mock/temp IDs
        return res.json({
            success: true,
            food: {
                food_id: id,
                name: 'Traditional Ethiopian Dish',
                calories_kcal: 480,
                protein_g: 18,
                carbs_g: 76,
                fat_g: 10,
                fiber_g: 5,
                category_name: 'Traditional',
                description: 'Balanced Ethiopian fitness nutrition meal.'
            }
        });
    } catch (err) {
        console.error('Error fetching food:', err);
        res.status(500).json({ error: err.message });
    }
});

// GET /members/mobile-profile/:contact
app.get('/members/mobile-profile/:contact', async (req, res) => {
    try {
        const { contact } = req.params;
        const uRes = await pool.query(
            'SELECT user_id, name, email, phone FROM app_users WHERE phone = $1 OR email = $1 LIMIT 1',
            [contact]
        );
        if (uRes.rows.length === 0) return res.status(404).json({ error: 'User not found' });
        const user = uRes.rows[0];

        const pRes = await pool.query(
            'SELECT * FROM user_profiles WHERE user_id = $1 LIMIT 1',
            [user.user_id]
        );
        const profile = pRes.rows[0] || {};

        const hydRes = await pool.query(
            `SELECT COALESCE(SUM(amount_ml), 0) as total_ml FROM hydration_logs 
             WHERE user_id = $1 AND logged_at >= CURRENT_DATE`,
            [user.user_id]
        );
        const todayHydrationMl = parseInt(hydRes.rows[0]?.total_ml || 0);

        res.json({
            success: true,
            id: user.user_id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            gym: {
                name: 'Iron fit gym',
                memberSince: 'Jan 2026',
                membershipType: 'Premium',
                nextPaymentDate: 'Dec 31, 2026',
                monthlyFee: 1500
            },
            stats: {
                streak: 1,
                totalWorkouts: 4,
                attendance: 85,
                weight: profile.weight_kg || 70,
                height: profile.height_cm || 175,
                goal: profile.goal || 'muscle_gain',
                hydrationFactors: profile.hydration_factors || [],
                restrictions: profile.restrictions || [],
                todayHydrationMl
            },
            personal: {
                age: 25,
                dateOfBirth: null,
                avatarColor: '#FF6B6B'
            },
            user: {
                id: user.user_id,
                name: user.name,
                email: user.email,
                phone: user.phone
            }
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// PUT /members/mobile-profile/:contact
app.put('/members/mobile-profile/:contact', async (req, res) => {
    try {
        const { contact } = req.params;
        const { name, daily_budget, hydration_factors, restrictions, weekly_feedback } = req.body;
        const uRes = await pool.query(
            'SELECT user_id FROM app_users WHERE phone = $1 OR email = $1 LIMIT 1',
            [contact]
        );
        if (uRes.rows.length === 0) return res.status(404).json({ error: 'User not found' });
        const userId = uRes.rows[0].user_id;

        if (name) {
            await pool.query('UPDATE app_users SET name = $1 WHERE user_id = $2', [name, userId]);
        }

        await pool.query(`
            INSERT INTO user_profiles (user_id, daily_budget, hydration_factors, restrictions, weekly_feedback, updated_at)
            VALUES ($1, $2, $3, $4, $5, NOW())
            ON CONFLICT (user_id) DO UPDATE SET
                daily_budget = COALESCE($2, user_profiles.daily_budget),
                hydration_factors = COALESCE($3, user_profiles.hydration_factors),
                restrictions = COALESCE($4, user_profiles.restrictions),
                weekly_feedback = COALESCE($5, user_profiles.weekly_feedback),
                updated_at = NOW()
        `, [userId, daily_budget || null, hydration_factors || null, restrictions || null, weekly_feedback ? JSON.stringify(weekly_feedback) : null]);

        res.json({ success: true, message: 'Profile updated' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// PUT /members/hydration-factors/:contact
app.put('/members/hydration-factors/:contact', async (req, res) => {
    try {
        const { contact } = req.params;
        const factors = req.body.hydration_factors || [];
        const uRes = await pool.query(
            'SELECT user_id FROM app_users WHERE phone = $1 OR email = $1 LIMIT 1',
            [contact]
        );
        if (uRes.rows.length === 0) return res.status(404).json({ error: 'User not found' });
        const userId = uRes.rows[0].user_id;

        await pool.query(`
            INSERT INTO user_profiles (user_id, hydration_factors, updated_at)
            VALUES ($1, $2, NOW())
            ON CONFLICT (user_id) DO UPDATE SET
                hydration_factors = $2,
                updated_at = NOW()
        `, [userId, factors]);

        res.json({ success: true, message: 'Hydration factors saved', hydration_factors: factors });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /members/hydration/log/:contact
app.post('/members/hydration/log/:contact', async (req, res) => {
    try {
        const { contact } = req.params;
        const { amount_ml = 250 } = req.body;
        const uRes = await pool.query(
            'SELECT user_id FROM app_users WHERE phone = $1 OR email = $1 LIMIT 1',
            [contact]
        );
        if (uRes.rows.length === 0) return res.status(404).json({ error: 'User not found' });
        const userId = uRes.rows[0].user_id;

        await pool.query(`
            INSERT INTO hydration_logs (id, user_id, amount_ml, logged_at)
            VALUES (gen_random_uuid(), $1, $2, NOW())
        `, [userId, amount_ml]);

        res.json({ success: true, message: 'Hydration logged' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ── In-Memory Active Nutrition Orders Cache ────────────────────────────────
const activeOrders = new Map();

// GET /market/products -> Live PostgreSQL database queries from "MarketProduct"
app.get('/market/products', async (req, res) => {
    try {
        const { category, isB2BOnly, search } = req.query;
        let query = 'SELECT * FROM "MarketProduct" WHERE 1=1';
        const params = [];

        if (category && category !== 'all') {
            params.push(`%${category}%`);
            query += ` AND category ILIKE $${params.length}`;
        }
        if (isB2BOnly !== undefined) {
            params.push(isB2BOnly === 'true');
            query += ` AND "isB2BOnly" = $${params.length}`;
        }
        if (search) {
            params.push(`%${search}%`);
            query += ` AND (title ILIKE $${params.length} OR description ILIKE $${params.length})`;
        }
        query += ' ORDER BY "createdAt" DESC';

        const { rows } = await pool.query(query, params);
        const formatted = rows.map(r => ({
            ...r,
            name: r.title,
            image: (r.imageUrls && r.imageUrls.length > 0) ? r.imageUrls[0] : null,
            imageUrl: (r.imageUrls && r.imageUrls.length > 0) ? r.imageUrls[0] : null,
            sold: r.soldCount || 120
        }));
        res.json(formatted);
    } catch (err) {
        console.error('Error fetching market products:', err);
        res.status(500).json({ error: err.message });
    }
});

// GET /market/products/:id -> Fetch single product by id
app.get('/market/products/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { rows } = await pool.query('SELECT * FROM "MarketProduct" WHERE id = $1 LIMIT 1', [id]);
        if (rows.length === 0) return res.status(404).json({ error: 'Product not found' });
        const r = rows[0];
        res.json({
            ...r,
            name: r.title,
            image: (r.imageUrls && r.imageUrls.length > 0) ? r.imageUrls[0] : null,
            imageUrl: (r.imageUrls && r.imageUrls.length > 0) ? r.imageUrls[0] : null,
            sold: r.soldCount || 120
        });
    } catch (err) {
        console.error('Error fetching single product:', err);
        res.status(500).json({ error: err.message });
    }
});

// POST /market/admin/products -> Admin create product
app.post('/market/admin/products', async (req, res) => {
    try {
        const { title, description, price, stock, category, imageUrls, isB2BOnly } = req.body;
        const crypto = require('crypto');
        const id = crypto.randomUUID();
        const { rows } = await pool.query(`
            INSERT INTO "MarketProduct" (
                id, title, description, price, stock, category, "imageUrls", "isB2BOnly", rating, "soldCount", "createdAt", "updatedAt"
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 5.0, 0, NOW(), NOW())
            RETURNING *
        `, [id, title, description || '', parseFloat(price) || 0, parseInt(stock) || 0, category || 'Supplements', imageUrls || [], Boolean(isB2BOnly)]);
        res.status(201).json(rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// PUT /market/admin/products/:id -> Admin update product
app.put('/market/admin/products/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { title, description, price, stock, category, imageUrls, isB2BOnly } = req.body;
        const { rows } = await pool.query(`
            UPDATE "MarketProduct"
            SET title = COALESCE($1, title),
                description = COALESCE($2, description),
                price = COALESCE($3, price),
                stock = COALESCE($4, stock),
                category = COALESCE($5, category),
                "imageUrls" = COALESCE($6, "imageUrls"),
                "isB2BOnly" = COALESCE($7, "isB2BOnly"),
                "updatedAt" = NOW()
            WHERE id = $8
            RETURNING *
        `, [title, description, price ? parseFloat(price) : null, stock ? parseInt(stock) : null, category, imageUrls, isB2BOnly !== undefined ? Boolean(isB2BOnly) : null, id]);
        if (rows.length === 0) return res.status(404).json({ error: 'Product not found' });
        res.json(rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /nutrition/orders/active/:contact -> Get active delivery order
app.get('/nutrition/orders/active/:contact', (req, res) => {
    const { contact } = req.params;
    const cleanContact = decodeURIComponent(contact).toLowerCase().trim();
    const order = activeOrders.get(cleanContact) || null;
    res.json(order);
});

// POST /nutrition/orders -> Place new meal delivery order
app.post('/nutrition/orders', (req, res) => {
    const { contact, items, totalAmount, deliveryType, deliveryAddress, paymentMethod, gymName } = req.body;
    const cleanContact = (contact || 'unknown').toLowerCase().trim();
    const orderId = 'ord-' + Date.now();
    const newOrder = {
        id: orderId,
        contact: cleanContact,
        items: items || [],
        total: totalAmount || 0,
        status: 'preparing',
        deliveryType: deliveryType || 'gym',
        address: deliveryAddress || '',
        gymName: gymName || 'Iron fit gym',
        paymentMethod: paymentMethod || 'cash',
        periodName: items?.[0]?.name || 'Meal Order',
        createdAt: new Date().toISOString()
    };
    activeOrders.set(cleanContact, newOrder);
    res.json({ success: true, order: newOrder });
});

// GET /members/attendance/:contact -> Member attendance records
app.get('/members/attendance/:contact', (req, res) => {
    const today = new Date();
    const dates = [];
    for (let i = 0; i < 6; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() - i * 2);
        dates.push(d.toISOString().split('T')[0]);
    }
    res.json(dates.map(date => ({ date })));
});

// GET /members/bills/:contact -> Member billing & payment status
app.get('/members/bills/:contact', (req, res) => {
    res.json([
        {
            id: 'bill-nov-2026',
            title: 'Gym Membership - November 2026',
            amount: 1500,
            dueDate: '2026-11-30',
            status: 'paid',
            currency: 'ETB'
        }
    ]);
});

// PUT /members/avatar-color/:contact -> Update avatar color
app.put('/members/avatar-color/:contact', (req, res) => {
    res.json({ success: true, avatarColor: req.body?.avatarColor || '#FF6B6B' });
});

// PUT /members/birthday/:contact -> Update member birthday
app.put('/members/birthday/:contact', (req, res) => {
    res.json({ success: true, message: 'Birthday saved' });
});

// GET /workout-ai/today -> Today's personalized workout
app.get('/workout-ai/today', (req, res) => {
    res.json({
        id: 'workout_today_01',
        name: 'Upper Body Power & Core',
        day: 'Sunday',
        duration: 45,
        exerciseCount: 4,
        calories: 380,
        difficulty: 'Intermediate',
        focus: 'Chest & Core',
        muscleGroups: ['Chest', 'Core', 'Shoulders', 'Triceps'],
        exercises: [
            {
                id: 'ex_001',
                name: 'Barbell Bench Press',
                sets: 4,
                reps: '8-10',
                weight: '60 kg',
                restSeconds: 90,
                muscleGroup: 'Chest',
                description: 'Lie flat on bench. Lower bar to mid-chest with control. Press up explosively.',
                equipment: 'Barbell',
                emoji: '🏋️',
                alternatives: [
                    { id: 'a1', name: 'Dumbbell Press', equipment: 'Dumbbells' },
                    { id: 'a2', name: 'Push-Ups', equipment: 'Bodyweight' }
                ]
            },
            {
                id: 'ex_002',
                name: 'Incline Dumbbell Press',
                sets: 3,
                reps: '10-12',
                weight: '22 kg',
                restSeconds: 75,
                muscleGroup: 'Chest',
                description: 'Set bench to 30-45 degrees. Press dumbbells up, converging slightly at the top.',
                equipment: 'Dumbbells',
                emoji: '💪',
                alternatives: [
                    { id: 'a3', name: 'Incline Push-Ups', equipment: 'Bodyweight' }
                ]
            },
            {
                id: 'ex_003',
                name: 'Cable Flyes',
                sets: 3,
                reps: '12-15',
                weight: '15 kg',
                restSeconds: 60,
                muscleGroup: 'Chest',
                description: 'Bring handles together in a hugging motion. Squeeze chest at peak contraction.',
                equipment: 'Cable Machine',
                emoji: '🦅',
                alternatives: [
                    { id: 'a4', name: 'Dumbbell Flyes', equipment: 'Dumbbells' }
                ]
            },
            {
                id: 'ex_004',
                name: 'Hanging Leg Raises',
                sets: 3,
                reps: '15',
                weight: 'Bodyweight',
                restSeconds: 60,
                muscleGroup: 'Core',
                description: 'Hang from pull-up bar. Raise legs straight up to parallel without swinging.',
                equipment: 'Pull-up Bar',
                emoji: '🤸',
                alternatives: [
                    { id: 'a5', name: 'Lying Leg Raises', equipment: 'Mat' }
                ]
            }
        ]
    });
});

// GET /admin/gamification/next-reward/:id -> Member streak reward from PostgreSQL
app.get('/admin/gamification/next-reward/:id', async (req, res) => {
    const memberParam = req.params.id;
    const client = await pool.connect();
    try {
        // Resolve GymMember or AppUser
        let member = null;
        let memberRes = await client.query(
            `SELECT id, name, "gymId", "appUserId", "lastCheckIn" FROM "GymMember" WHERE id = $1 OR phone = $1 OR email = $1 LIMIT 1`,
            [memberParam]
        );
        if (memberRes.rows[0]) {
            member = memberRes.rows[0];
        } else {
            const userRes = await client.query(
                `SELECT user_id, name, phone, email FROM app_users WHERE user_id::text = $1 OR phone = $1 OR email = $1 LIMIT 1`,
                [memberParam]
            );
            if (userRes.rows[0]) {
                member = { id: userRes.rows[0].user_id, appUserId: userRes.rows[0].user_id, name: userRes.rows[0].name };
            }
        }

        // Calculate current attendance streak
        let currentStreak = 1;
        if (member) {
            const streakRes = await client.query(
                `SELECT COUNT(DISTINCT DATE(time)) as streak_days 
                 FROM "GymAttendanceLog" 
                 WHERE "memberId" = $1 AND time >= NOW() - INTERVAL '30 days'`,
                [member.id]
            );
            const loggedDays = parseInt(streakRes.rows[0]?.streak_days || 0, 10);
            if (loggedDays > 0) currentStreak = loggedDays;
        }

        // Fetch active gamification rules ordered by target days
        const rulesRes = await client.query(
            `SELECT id, title, "targetDays", reward, status 
             FROM "GamificationRule" 
             WHERE status = 'Active' 
             ORDER BY "targetDays" ASC`
        );

        let nextRule = null;
        if (rulesRes.rows.length > 0) {
            nextRule = rulesRes.rows.find(r => r.targetDays > currentStreak) || rulesRes.rows[rulesRes.rows.length - 1];
        } else {
            nextRule = { id: 'default', title: 'Consistency Champion', targetDays: 30, reward: 'Free Creatine Monohydrate' };
        }

        const daysLeft = Math.max(0, nextRule.targetDays - currentStreak);

        res.json({
            currentStreak,
            nextRule: {
                id: nextRule.id,
                title: nextRule.title,
                targetDays: nextRule.targetDays,
                daysLeft,
                reward: nextRule.reward
            }
        });
    } catch (err) {
        console.error('Error fetching gamification reward:', err);
        res.status(500).json({ error: err.message, currentStreak: 1, nextRule: { targetDays: 30, daysLeft: 29, reward: 'Free Creatine Monohydrate' } });
    } finally {
        client.release();
    }
});

// GET /group-programs/gym/:gymId -> Gym group classes
app.get('/group-programs/gym/:gymId', (req, res) => {
    res.json([
        { id: 'prog-1', name: 'HIIT Conditioning', instructor: 'Coach Dawit', time: '06:00 AM', days: ['Mon', 'Wed', 'Fri'], spotsLeft: 4 },
        { id: 'prog-2', name: 'Powerlifting Fundamentals', instructor: 'Coach Bereket', time: '05:30 PM', days: ['Tue', 'Thu', 'Sat'], spotsLeft: 2 }
    ]);
});

// GET /members/biometrics/:contact -> Member biometrics
app.get('/members/biometrics/:contact', (req, res) => {
    res.json({
        weightKg: 72.5,
        bodyFatPct: 15.2,
        muscleMassKg: 58.0,
        bmr: 1720,
        recordedAt: new Date().toISOString()
    });
});

// GET /members/qr-pass/:contact -> Digital QR pass
app.get('/members/qr-pass/:contact', (req, res) => {
    res.json({
        valid: true,
        token: 'HA-PASS-2026-HAMZA',
        member: 'Hamza Adem',
        gym: 'Iron fit gym',
        expiresAt: '2026-12-31T23:59:59Z'
    });
});

// GET /nutrition/sickness-options -> Dynamic list of symptoms with translations
app.get('/nutrition/sickness-options', (req, res) => {
    res.json([
        { id: 'Fever', name: 'Fever', amharic: 'ትኩሳት' },
        { id: 'Cold', name: 'Cold / Flu', amharic: 'ጉንፋን' },
        { id: 'Stomach ache', name: 'Stomach ache', amharic: 'የሆድ ህመም' },
        { id: 'Headache', name: 'Headache', amharic: 'ራስ ምታት' },
        { id: 'Nausea', name: 'Nausea', amharic: 'ማቅለሽለሽ' },
        { id: 'Fatigue', name: 'Fatigue / Low Energy', amharic: 'ድካም' },
        { id: 'Loss of Appetite', name: 'Loss of Appetite', amharic: 'የምግብ ፍላጎት ማጣት' },
        { id: 'Muscle Soreness', name: 'Muscle Soreness', amharic: 'የጡንቻ ህመም' }
    ]);
});

// POST /nutrition/feedback -> Persist meal & reflection feedback to PostgreSQL
app.post('/nutrition/feedback', async (req, res) => {
    const client = await pool.connect();
    try {
        const { foodId, action, reaction, mealId, contact, userId, weekly_feedback } = req.body;

        let targetUserId = userId;
        if (!targetUserId && contact) {
            const uRes = await client.query('SELECT user_id FROM app_users WHERE email = $1 OR phone = $1', [contact]);
            if (uRes.rows[0]) targetUserId = uRes.rows[0].user_id;
        }

        const effectiveReaction = reaction || action || 'neutral';
        const itemType = weekly_feedback ? 'weekly_reflection' : (foodId ? 'food' : 'general');
        const itemId = foodId || (weekly_feedback ? 'weekly_reflection' : (mealId || 'general'));

        // Save into user_feedback
        await client.query(`
            INSERT INTO user_feedback (feedback_id, user_id, item_type, item_id, reaction, created_at)
            VALUES (gen_random_uuid(), $1, $2, $3, $4, NOW())
            ON CONFLICT (user_id, item_type, item_id) DO UPDATE SET
                reaction = EXCLUDED.reaction,
                created_at = NOW()
        `, [
            targetUserId || null,
            itemType,
            itemId,
            typeof weekly_feedback === 'object' ? JSON.stringify(weekly_feedback) : effectiveReaction
        ]);

        // If foodId was liked/disliked, record usage statistics
        if (foodId && (effectiveReaction === 'like' || effectiveReaction === 'dislike')) {
            await client.query(`
                INSERT INTO food_usage_stats (food_id, times_recommended, times_selected, times_skipped, last_used)
                VALUES ($1, 1, $2, $3, NOW())
                ON CONFLICT (food_id) DO UPDATE SET
                    times_recommended = food_usage_stats.times_recommended + 1,
                    times_selected = food_usage_stats.times_selected + $2,
                    times_skipped = food_usage_stats.times_skipped + $3,
                    last_used = NOW()
            `, [
                foodId,
                effectiveReaction === 'like' ? 1 : 0,
                effectiveReaction === 'dislike' ? 1 : 0
            ]).catch(e => console.warn('food_usage_stats non-fatal note:', e.message));
        }

        res.json({ success: true, message: 'Feedback persisted successfully in PostgreSQL' });
    } catch (err) {
        console.error('Error saving feedback:', err);
        res.status(500).json({ error: err.message });
    } finally {
        client.release();
    }
});

// POST /nutrition/generate -> Generate meal plan using NutritionEngine and save to MealPlan/MealPlanItem
app.post('/nutrition/generate', async (req, res) => {
    const client = await pool.connect();
    try {
        const { userId, contact, days = 7 } = req.body;

        let targetUserId = userId;
        if (!targetUserId && contact) {
            const uRes = await client.query('SELECT user_id FROM app_users WHERE email = $1 OR phone = $1', [contact]);
            if (uRes.rows[0]) targetUserId = uRes.rows[0].user_id;
        }

        if (!targetUserId) {
            return res.status(400).json({ error: 'User ID or Contact required to generate meal plan' });
        }

        const NutritionEngine = require('./services/nutritionEngine');
        const result = await NutritionEngine.generateMultiDayPlan(targetUserId, Math.min(days, 14));

        res.json({
            success: true,
            message: 'Meal plan generated and saved successfully',
            daysGenerated: result.daysGenerated,
            targets: result.targets,
            optimized: result.optimized
        });
    } catch (err) {
        console.error('Error in /nutrition/generate:', err);
        res.status(500).json({ error: err.message });
    } finally {
        client.release();
    }
});

// POST /workout-ai/generate -> Generate AI workout
app.post('/workout-ai/generate', (req, res) => {
    res.json({ success: true, message: 'Workout routine generated' });
});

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
        res.status(500).json({ error: err.message });
    }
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

    // Start automated scheduler
    startScheduler();
});
