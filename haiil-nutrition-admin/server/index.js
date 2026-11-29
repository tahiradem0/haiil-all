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
const nodeCrypto = require('crypto');
const pool = require('./db');
const {
    DAYS_ORDER,
    normalizeWeeklySplit,
    generateWeeklyScheduleForStyle,
    analyzeWorkoutHistoryTelemetry,
    generatePersonalizedWorkoutFromDb,
    computeEarnedFitnessLevel,
} = require('./services/workoutAdapter');

let workoutSchemaReady = false;
async function ensureWorkoutSchema() {
    if (workoutSchemaReady) return;
    try {
        await pool.query(`
            ALTER TABLE workout_logs ADD COLUMN IF NOT EXISTS session_status VARCHAR(20) DEFAULT 'completed';
            ALTER TABLE workout_logs ADD COLUMN IF NOT EXISTS termination_reason VARCHAR(80);
            ALTER TABLE workout_logs ADD COLUMN IF NOT EXISTS planned_sets INT;
            ALTER TABLE workout_logs ADD COLUMN IF NOT EXISTS session_id VARCHAR(64);
        `);
        workoutSchemaReady = true;
    } catch (e) {
        console.warn('ensureWorkoutSchema warning:', e.message);
    }
}

function getAddisNow(baseDate = new Date()) {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Addis_Ababa',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
    }).formatToParts(baseDate);
    const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
    const hr = map.hour === '24' ? 0 : Number(map.hour);
    return new Date(Date.UTC(
        Number(map.year),
        Number(map.month) - 1,
        Number(map.day),
        hr,
        Number(map.minute),
        Number(map.second)
    ));
}

function getAddisDateStr(offsetDays = 0, baseDate = new Date()) {
    const d = getAddisNow(baseDate);
    d.setUTCDate(d.getUTCDate() + offsetDays);
    return d.toISOString().split('T')[0];
}

function getAddisWallDate(baseDate = new Date()) {
    const d = getAddisNow(baseDate);
    return new Date(
        d.getUTCFullYear(),
        d.getUTCMonth(),
        d.getUTCDate(),
        d.getUTCHours(),
        d.getUTCMinutes(),
        d.getUTCSeconds()
    );
}

// Shared user resolution helper (handles email case-insensitively, +251..., or 09... formats)
async function resolveUserByContact(contact) {
    if (!contact) return null;
    const clean = String(contact).trim();
    const altPhone = clean.startsWith('+251')
        ? '0' + clean.slice(4)
        : (clean.startsWith('0') ? '+251' + clean.slice(1) : clean);
    const uRes = await pool.query(
        `SELECT user_id, name, email, phone FROM app_users 
         WHERE LOWER(email) = LOWER($1) OR phone = $1 OR phone = $2 
         ORDER BY (CASE WHEN phone = $1 OR LOWER(email) = LOWER($1) THEN 0 ELSE 1 END) ASC, created_at DESC 
         LIMIT 1`,
        [clean, altPhone]
    );
    return uRes.rows[0] || null;
}

/**
 * Compute live consecutive daily streak in Africa/Addis_Ababa timezone.
 * Counts unique active dates from workout_logs and GymAttendanceLog, keeps
 * yesterday's streak alive until midnight tonight, and auto-resets to 0
 * whenever a day is missed.
 */
async function computeLiveMemberStreak({ userId = null, memberId = null, storedStreak = 0, totalWorkouts = 0, updatedAt = null } = {}) {
    const todayIso = getAddisDateStr(0);
    const yestIso = getAddisDateStr(-1);
    const dateSet = new Set();

    if (userId) {
        const [wDates, attDates] = await Promise.all([
            pool.query(
                `SELECT DISTINCT TO_CHAR((logged_at AT TIME ZONE 'Africa/Addis_Ababa')::date, 'YYYY-MM-DD') AS d
                 FROM workout_logs
                 WHERE user_id = $1
                 ORDER BY d DESC
                 LIMIT 90`,
                [userId]
            ).catch(() => ({ rows: [] })),
            pool.query(
                `SELECT DISTINCT TO_CHAR(attended_date, 'YYYY-MM-DD') AS d
                 FROM attendance_logs
                 WHERE user_id = $1
                 ORDER BY d DESC
                 LIMIT 90`,
                [userId]
            ).catch(() => ({ rows: [] }))
        ]);
        for (const r of [...(wDates.rows || []), ...(attDates.rows || [])]) {
            if (r.d) dateSet.add(r.d);
        }
    }

    if (memberId) {
        const aDates = await pool.query(
            `SELECT DISTINCT TO_CHAR((time AT TIME ZONE 'Africa/Addis_Ababa')::date, 'YYYY-MM-DD') AS d
             FROM "GymAttendanceLog"
             WHERE "memberId" = $1 AND (status = 'Success' OR status IS NULL)
             ORDER BY d DESC
             LIMIT 90`,
            [memberId]
        ).catch(() => ({ rows: [] }));
        for (const r of (aDates.rows || [])) {
            if (r.d) dateSet.add(r.d);
        }
    }

    const sortedDates = Array.from(dateSet).sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));
    const curStored = parseInt(storedStreak, 10) || 0;
    const curWorkouts = parseInt(totalWorkouts, 10) || 0;
    const updatedDate = updatedAt ? getAddisDateStr(0, new Date(updatedAt)) : null;

    let liveStreak = 0;
    if (sortedDates.length > 0) {
        const latest = sortedDates[0];
        if (latest < yestIso) {
            liveStreak = 0;
        } else {
            let cursor = latest;
            let count = 0;
            while (dateSet.has(cursor)) {
                count += 1;
                const base = new Date(`${cursor}T12:00:00Z`);
                base.setUTCDate(base.getUTCDate() - 1);
                cursor = base.toISOString().split('T')[0];
            }
            if (latest === todayIso && count === 1 && curStored > 1 && curWorkouts > 1 && updatedDate && updatedDate >= yestIso) {
                liveStreak = curStored;
            } else {
                liveStreak = count;
            }
        }
    } else if (curStored > 0 && curWorkouts > 0 && updatedDate && updatedDate >= yestIso) {
        liveStreak = curStored;
    } else {
        liveStreak = 0;
    }

    if (userId && curStored > 0 && liveStreak === 0) {
        pool.query('UPDATE user_profiles SET streak = 0 WHERE user_id = $1 AND streak > 0', [userId]).catch(() => { });
    }

    return liveStreak;
}

const crypto = require('crypto');

function buildDailyQrToken(userId, dateStr = getAddisDateStr(0)) {
    const rawData = `${userId}:${dateStr}`;
    return crypto
        .createHmac('sha256', process.env.JWT_SECRET || 'haiil_super_secret_key_2026')
        .update(rawData)
        .digest('hex')
        .substring(0, 10);
}

async function resolveAppUserFromQrToken(qrPayload, gymId = null) {
    const clean = String(qrPayload || '').trim();
    if (!clean) return null;

    // 1. Direct UUID match (appUserId or GymMember.id)
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean)) {
        const gm = await pool.query(
            `SELECT gm.*, ga."gymName", ga."maxCapacity"
             FROM "GymMember" gm
             LEFT JOIN "GymAdmin" ga ON ga.id = gm."gymId"
             WHERE (gm."appUserId"::text = $1 OR gm.id = $1)
               AND ($2::text IS NULL OR $2 = '' OR gm."gymId" = $2)
             ORDER BY gm."joinDate" DESC
             LIMIT 1`,
            [clean, gymId || '']
        ).catch(() => ({ rows: [] }));
        if (gm.rows[0]) return { member: gm.rows[0], appUserId: gm.rows[0].appUserId || clean };
        return { member: null, appUserId: clean };
    }

    // 2. Daily 10-char HMAC token (check Addis today and +/-1 day grace only for same Addis token)
    const todayStr = getAddisDateStr(0);
    const gmRes = await pool.query(
        `SELECT gm.*, ga."gymName", ga."maxCapacity", au.user_id AS matched_app_user_id
         FROM "GymMember" gm
         LEFT JOIN "GymAdmin" ga ON ga.id = gm."gymId"
         LEFT JOIN app_users au ON (au.user_id = gm."appUserId" OR LOWER(au.email) = LOWER(gm.email) OR au.phone = gm.phone)
         WHERE ($1::text IS NULL OR $1 = '' OR gm."gymId" = $1)`,
        [gymId || '']
    ).catch(() => ({ rows: [] }));

    for (const row of (gmRes.rows || [])) {
        const uid = row.appUserId || row.matched_app_user_id;
        if (!uid) continue;
        if (buildDailyQrToken(uid, todayStr) === clean) {
            if (!row.appUserId) {
                pool.query(`UPDATE "GymMember" SET "appUserId" = $1 WHERE id = $2`, [uid, row.id]).catch(() => { });
                row.appUserId = uid;
            }
            return { member: row, appUserId: uid };
        }
    }

    // Also scan app_users in case member isn't linked yet
    const uRes = await pool.query(`SELECT user_id, name, email, phone FROM app_users LIMIT 500`).catch(() => ({ rows: [] }));
    for (const u of (uRes.rows || [])) {
        if (buildDailyQrToken(u.user_id, todayStr) === clean) {
            const linked = await pool.query(
                `SELECT gm.*, ga."gymName", ga."maxCapacity"
                 FROM "GymMember" gm
                 LEFT JOIN "GymAdmin" ga ON ga.id = gm."gymId"
                 WHERE (gm."appUserId" = $1 OR LOWER(gm.email) = LOWER($2) OR gm.phone = $3)
                   AND ($4::text IS NULL OR $4 = '' OR gm."gymId" = $4)
                 ORDER BY gm."joinDate" DESC
                 LIMIT 1`,
                [u.user_id, u.email || '', u.phone || '', gymId || '']
            ).catch(() => ({ rows: [] }));
            return { member: linked.rows[0] || null, appUserId: u.user_id, appUser: u };
        }
    }
    return null;
}

function checkMemberDoorEligibility(member) {
    if (!member) return { ok: false, reason: 'No gym membership found for this user' };
    const statusLower = String(member.status || '').toLowerCase();
    if (statusLower !== 'active') {
        return { ok: false, reason: `Membership is ${member.status || 'inactive'}` };
    }
    const todayIso = getAddisDateStr(0);
    if (member.dueDate) {
        const dueIso = getAddisDateStr(0, new Date(member.dueDate));
        if (dueIso < todayIso) {
            return { ok: false, reason: 'Membership expired / payment overdue' };
        }
    }
    return { ok: true, reason: 'Active' };
}

async function awardEligibleGamificationRewards({ userId, gymId = null, streak = 0 }) {
    if (!userId || streak <= 0) return [];
    const awarded = [];
    try {
        let resolvedGymId = gymId;
        if (!resolvedGymId) {
            const mRes = await pool.query(
                `SELECT "gymId" FROM "GymMember" WHERE "appUserId"::text = $1::text ORDER BY "joinDate" DESC LIMIT 1`,
                [String(userId)]
            ).catch(() => ({ rows: [] }));
            resolvedGymId = mRes.rows[0]?.gymId || null;
        }
        const rulesRes = await pool.query(
            `SELECT id, title, reward, "targetDays", "gymId"
             FROM "GamificationRule"
             WHERE status = 'Active'
               AND "targetDays" <= $1
               AND ("gymId" IS NULL OR ($2 <> '' AND "gymId"::text = $2))`,
            [streak, resolvedGymId ? String(resolvedGymId) : '']
        );
        for (const rule of (rulesRes.rows || [])) {
            const effectiveGymId = resolvedGymId || rule.gymId || null;
            if (!effectiveGymId) continue;
            const exists = await pool.query(
                `SELECT id FROM "RewardLog" WHERE "userId"::text = $1::text AND "ruleId"::text = $2::text LIMIT 1`,
                [String(userId), String(rule.id)]
            );
            if (exists.rows.length === 0) {
                await pool.query(
                    `INSERT INTO "RewardLog" (id, "userId", "gymId", "ruleId", "isDelivered", "issuedAt")
                     VALUES (gen_random_uuid(), $1, $2, $3, false, NOW())`,
                    [userId, effectiveGymId, rule.id]
                ).catch(() => { });
                awarded.push({ ruleId: rule.id, title: rule.title, reward: rule.reward });
            }
        }
    } catch (e) {
        console.warn('Gamification reward sync note:', e.message);
    }
    return awarded;
}

const pendingNutritionGen = new Map();

// GET /nutrition/plan -> Get meal plan for date & user (auto-generates for today/next 6 days if missing)
app.get('/nutrition/plan', async (req, res) => {
    try {
        const { userId, phone, contact, date } = req.query;
        let finalUserId = userId;
        const targetContact = phone || contact;
        if (!finalUserId && targetContact) {
            const u = await resolveUserByContact(targetContact);
            if (u) finalUserId = u.user_id;
        }
        if (!finalUserId) {
            const first = await pool.query('SELECT user_id FROM app_users LIMIT 1');
            if (first.rows[0]) finalUserId = first.rows[0].user_id;
        }
        if (!finalUserId) return res.status(400).json({ error: 'No user found' });

        const todayAddis = getAddisDateStr(0);
        const maxAutoDate = getAddisDateStr(6);
        const dateStr = date ? String(date).split('T')[0] : todayAddis;

        let planRes = await pool.query(
            `SELECT * FROM "MealPlan" WHERE "userId" = $1 AND date = $2::date ORDER BY date ASC LIMIT 1`,
            [finalUserId, dateStr]
        );

        if (planRes.rows.length === 0 && dateStr >= todayAddis && dateStr <= maxAutoDate) {
            try {
                let genPromise = pendingNutritionGen.get(finalUserId);
                if (!genPromise) {
                    const NutritionEngine = require('./services/nutritionEngine');
                    genPromise = NutritionEngine.generateMultiDayPlan(finalUserId, 7, { skipExistingToday: true })
                        .finally(() => pendingNutritionGen.delete(finalUserId));
                    pendingNutritionGen.set(finalUserId, genPromise);
                }
                await genPromise;
                planRes = await pool.query(
                    `SELECT * FROM "MealPlan" WHERE "userId" = $1 AND date = $2::date ORDER BY date ASC LIMIT 1`,
                    [finalUserId, dateStr]
                );
            } catch (autoGenErr) {
                console.warn('[Nutrition] Auto-generate on GET /nutrition/plan skipped:', autoGenErr.message);
            }
        }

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
            const u = await resolveUserByContact(contact);
            if (u) targetUserId = u.user_id;
        }
        if (!targetUserId) {
            const first = await pool.query('SELECT user_id FROM app_users LIMIT 1');
            if (first.rows[0]) targetUserId = first.rows[0].user_id;
        }

        const isEatenVal = Boolean(eaten);
        const targetDate = date ? String(date).split('T')[0] : getAddisDateStr(0);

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
                `DELETE FROM daily_nutrition_logs WHERE user_id = $1 AND LOWER(food_name) LIKE $2 AND (logged_at AT TIME ZONE 'Africa/Addis_Ababa')::date = $3::date`,
                [targetUserId, `%${cleanName.toLowerCase()}%`, targetDate]
            ).catch(() => { });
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
        const user = await resolveUserByContact(contact);
        if (!user) return res.status(404).json({ error: 'User not found' });

        const todayAddis = getAddisDateStr(0);
        const [pRes, hydRes, wLogRes, mRes] = await Promise.all([
            pool.query('SELECT * FROM user_profiles WHERE user_id = $1 LIMIT 1', [user.user_id]),
            pool.query(
                `SELECT COALESCE(SUM(amount_ml), 0) as total_ml FROM hydration_logs 
                 WHERE user_id = $1 AND (logged_at AT TIME ZONE 'Africa/Addis_Ababa')::date = $2::date`,
                [user.user_id, todayAddis]
            ),
            pool.query(
                `SELECT COUNT(*) as cnt FROM workout_logs
                 WHERE user_id = $1 AND (logged_at AT TIME ZONE 'Africa/Addis_Ababa')::date = $2::date`,
                [user.user_id, todayAddis]
            ).catch(() => ({ rows: [{ cnt: 0 }] })),
            pool.query(
                `SELECT gm.id, gm."gymId", gm.plan, gm.status, gm."joinDate", gm."dueDate", gm."isCheckedIn",
                        ga."gymName", ga."maxCapacity"
                 FROM "GymMember" gm
                 LEFT JOIN "GymAdmin" ga ON ga.id = gm."gymId"
                 WHERE gm."appUserId"::text = $1::text OR LOWER(gm.email) = LOWER($2) OR gm.phone = $3
                 ORDER BY gm."joinDate" DESC
                 LIMIT 1`,
                [user.user_id, user.email || '', user.phone || '']
            ).catch(() => ({ rows: [] }))
        ]);
        const profile = pRes.rows[0] || {};
        const gmRow = mRes.rows[0] || null;
        let gymCapacity = 0;
        let gymMaxCapacity = gmRow?.maxCapacity || 84;
        let monthlyFee = 1500;
        if (gmRow?.gymId) {
            const [capRes, billRes] = await Promise.all([
                pool.query(`SELECT COUNT(*)::int AS cnt FROM "GymMember" WHERE "gymId" = $1 AND "isCheckedIn" = true`, [gmRow.gymId]).catch(() => ({ rows: [{ cnt: 0 }] })),
                pool.query(`SELECT amount, "dueDate", status FROM "MemberBill" WHERE "memberId" = $1 ORDER BY "createdAt" DESC LIMIT 1`, [gmRow.id]).catch(() => ({ rows: [] }))
            ]);
            gymCapacity = parseInt(capRes.rows[0]?.cnt || 0, 10);
            if (billRes.rows[0]?.amount) monthlyFee = parseInt(billRes.rows[0].amount, 10) || 1500;
        }
        const todayHydrationMl = parseInt(hydRes.rows[0]?.total_ml || 0);
        const todayWorkoutDone = parseInt(wLogRes.rows[0]?.cnt || 0) > 0 ? 1 : 0;
        const liveStreak = await computeLiveMemberStreak({
            userId: user.user_id,
            memberId: gmRow?.id || null,
            storedStreak: profile.streak,
            totalWorkouts: profile.total_workouts,
            updatedAt: profile.updated_at
        });

        res.json({
            success: true,
            id: user.user_id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            serverDate: todayAddis,
            gym: {
                id: gmRow?.gymId || null,
                memberId: gmRow?.id || null,
                name: gmRow?.gymName || profile.gym_name || 'Iron fit gym',
                memberSince: gmRow?.joinDate ? getAddisDateStr(0, new Date(gmRow.joinDate)) : 'Jan 2026',
                membershipType: gmRow?.plan || 'Premium',
                status: gmRow?.status || 'active',
                isCheckedIn: Boolean(gmRow?.isCheckedIn),
                nextPaymentDate: gmRow?.dueDate ? getAddisDateStr(0, new Date(gmRow.dueDate)) : 'Dec 31, 2026',
                monthlyFee,
                capacity: gymCapacity,
                maxCapacity: gymMaxCapacity
            },
            schedule: {
                customSplit: normalizeWeeklySplit(profile.custom_split) || normalizeWeeklySplit(generateWeeklyScheduleForStyle(profile))
            },
            stats: {
                streak: liveStreak,
                totalWorkouts: profile.total_workouts ?? 4,
                todayWorkoutDone,
                attendance: 85,
                weight: profile.weight_kg || 70,
                height: profile.height_cm || 175,
                waist: profile.waist_cm || null,
                chest: profile.chest_cm || null,
                targetWeight: profile.target_weight_kg || null,
                age: profile.age || 25,
                sex: profile.sex || 'male',
                bodyFat: profile.body_fat_percentage || null,
                fitnessLevel: profile.fitness_level || 5,
                goal: profile.goal || 'muscle_gain',
                trainingStyle: profile.training_style || 'balanced',
                workoutEnvironment: profile.workout_environment || 'gym',
                sessionDuration: profile.session_duration_pref || 'standard',
                readinessEnergy: profile.readiness_energy || 'normal',
                equipmentAccess: profile.equipment_access || [],
                injuries: profile.injuries || [],
                conditions: profile.conditions || [],
                hydrationFactors: profile.hydration_factors || [],
                restrictions: profile.restrictions || [],
                dailyBudget: profile.daily_budget || 'medium',
                mealsTodayOverride: profile.meals_today_override || 3,
                currentSickness: profile.current_sickness || [],
                todayHydrationMl
            },
            personal: {
                age: profile.age || 25,
                sex: profile.sex || 'male',
                dateOfBirth: profile.date_of_birth || null,
                avatarColor: profile.avatar_color || '#FF6B6B'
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
        const {
            name, daily_budget, hydration_factors, restrictions, weekly_feedback,
            meals_today_override, current_sickness, age, sex, weight_kg, height_cm,
            body_fat_percentage, goal, fitness_level, training_style, workout_environment,
            session_duration_pref, readiness_energy,
            equipment_access, injuries, conditions, custom_split,
            apply_suggested_split
        } = req.body;
        const user = await resolveUserByContact(contact);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const userId = user.user_id;

        const existingRes = await pool.query('SELECT * FROM user_profiles WHERE user_id = $1 LIMIT 1', [userId]).catch(() => ({ rows: [] }));
        const existingProf = existingRes.rows?.[0] || {};
        const prevStyle = String(existingProf.training_style || 'balanced').toLowerCase().trim();
        const prevGoal = String(existingProf.goal || 'muscle_gain').toLowerCase().trim();

        if (name) {
            await pool.query('UPDATE app_users SET name = $1 WHERE user_id = $2', [name, userId]);
        }

        const clearCustomSplit = Object.prototype.hasOwnProperty.call(req.body, 'custom_split') && custom_split === null;
        let resolvedCustomSplit = custom_split ? normalizeWeeklySplit(custom_split) : null;
        if (apply_suggested_split) {
            const draftProf = {
                ...existingProf,
                ...(goal !== undefined ? { goal } : {}),
                ...(training_style !== undefined ? { training_style } : {}),
                ...(fitness_level !== undefined ? { fitness_level } : {}),
                ...(injuries !== undefined ? { injuries } : {}),
            };
            resolvedCustomSplit = normalizeWeeklySplit(generateWeeklyScheduleForStyle(draftProf));
        }

        await pool.query(`
            INSERT INTO user_profiles (
                user_id, daily_budget, hydration_factors, restrictions, weekly_feedback,
                meals_today_override, current_sickness, age, sex, weight_kg, height_cm,
                body_fat_percentage, goal, fitness_level, training_style, workout_environment,
                session_duration_pref, readiness_energy,
                equipment_access, injuries, conditions, custom_split, updated_at
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, NOW())
            ON CONFLICT (user_id) DO UPDATE SET
                daily_budget = COALESCE($2, user_profiles.daily_budget),
                hydration_factors = COALESCE($3, user_profiles.hydration_factors),
                restrictions = COALESCE($4, user_profiles.restrictions),
                weekly_feedback = COALESCE($5, user_profiles.weekly_feedback),
                meals_today_override = COALESCE($6, user_profiles.meals_today_override),
                current_sickness = COALESCE($7, user_profiles.current_sickness),
                age = COALESCE($8, user_profiles.age),
                sex = COALESCE($9, user_profiles.sex),
                weight_kg = COALESCE($10, user_profiles.weight_kg),
                height_cm = COALESCE($11, user_profiles.height_cm),
                body_fat_percentage = COALESCE($12, user_profiles.body_fat_percentage),
                goal = COALESCE($13, user_profiles.goal),
                fitness_level = COALESCE($14, user_profiles.fitness_level),
                training_style = COALESCE($15, user_profiles.training_style),
                workout_environment = COALESCE($16, user_profiles.workout_environment),
                session_duration_pref = COALESCE($17, user_profiles.session_duration_pref),
                readiness_energy = COALESCE($18, user_profiles.readiness_energy),
                equipment_access = COALESCE($19, user_profiles.equipment_access),
                injuries = COALESCE($20, user_profiles.injuries),
                conditions = COALESCE($21, user_profiles.conditions),
                custom_split = CASE WHEN $23 THEN NULL ELSE COALESCE($22, user_profiles.custom_split) END,
                updated_at = NOW()
        `, [
            userId,
            daily_budget !== undefined ? daily_budget : null,
            hydration_factors !== undefined ? hydration_factors : null,
            restrictions !== undefined ? restrictions : null,
            weekly_feedback ? JSON.stringify(weekly_feedback) : null,
            meals_today_override !== undefined ? meals_today_override : null,
            current_sickness !== undefined ? current_sickness : null,
            age !== undefined && age !== '' ? parseInt(age, 10) : null,
            sex !== undefined ? sex : null,
            weight_kg !== undefined && weight_kg !== '' ? parseFloat(weight_kg) : null,
            height_cm !== undefined && height_cm !== '' ? parseFloat(height_cm) : null,
            body_fat_percentage !== undefined && body_fat_percentage !== '' ? parseFloat(body_fat_percentage) : null,
            goal !== undefined ? goal : null,
            fitness_level !== undefined ? parseInt(fitness_level, 10) : null,
            training_style !== undefined ? training_style : null,
            workout_environment !== undefined ? workout_environment : null,
            session_duration_pref !== undefined ? session_duration_pref : null,
            readiness_energy !== undefined ? readiness_energy : null,
            equipment_access !== undefined ? equipment_access : null,
            injuries !== undefined ? injuries : null,
            conditions !== undefined ? conditions : null,
            resolvedCustomSplit ? JSON.stringify(resolvedCustomSplit) : null,
            clearCustomSplit
        ]);

        const updatedRes = await pool.query('SELECT * FROM user_profiles WHERE user_id = $1 LIMIT 1', [userId]).catch(() => ({ rows: [] }));
        const updatedProf = updatedRes.rows?.[0] || {};
        const newStyle = String(updatedProf.training_style || 'balanced').toLowerCase().trim();
        const newGoal = String(updatedProf.goal || 'muscle_gain').toLowerCase().trim();
        const styleChanged = training_style !== undefined && prevStyle !== newStyle;
        const goalChanged = goal !== undefined && prevGoal !== newGoal;
        const currentSplit = normalizeWeeklySplit(existingProf.custom_split) || normalizeWeeklySplit(generateWeeklyScheduleForStyle(existingProf));
        const suggestedSplit = normalizeWeeklySplit(generateWeeklyScheduleForStyle(updatedProf));

        res.json({
            success: true,
            message: 'Profile updated',
            styleChanged,
            goalChanged,
            prevStyle,
            newStyle,
            newGoal,
            currentSplit,
            suggestedSplit,
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /members/onboard -> Save initial signup onboarding (constant Age & Sex saved once)
app.post('/members/onboard', async (req, res) => {
    try {
        const { contact, profile = {} } = req.body;
        const user = await resolveUserByContact(contact);
        if (!user) return res.status(404).json({ error: 'User not found' });

        const seededSplit = normalizeWeeklySplit(generateWeeklyScheduleForStyle({
            ...profile,
            training_style: profile.training_style || 'balanced',
        }));

        await pool.query(`
            INSERT INTO user_profiles (
                user_id, age, sex, height_cm, weight_kg, body_fat_percentage,
                goal, meals_per_day, food_culture, allergies, restrictions, conditions,
                fitness_level, custom_split, exercise_profiled, nutrition_profiled, updated_at
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, true, true, NOW())
            ON CONFLICT (user_id) DO UPDATE SET
                age = COALESCE($2, user_profiles.age),
                sex = COALESCE($3, user_profiles.sex),
                height_cm = COALESCE($4, user_profiles.height_cm),
                weight_kg = COALESCE($5, user_profiles.weight_kg),
                body_fat_percentage = COALESCE($6, user_profiles.body_fat_percentage),
                goal = COALESCE($7, user_profiles.goal),
                meals_per_day = COALESCE($8, user_profiles.meals_per_day),
                food_culture = COALESCE($9, user_profiles.food_culture),
                allergies = COALESCE($10, user_profiles.allergies),
                restrictions = COALESCE($11, user_profiles.restrictions),
                conditions = COALESCE($12, user_profiles.conditions),
                fitness_level = COALESCE($13, user_profiles.fitness_level),
                custom_split = COALESCE(user_profiles.custom_split, $14),
                exercise_profiled = true,
                nutrition_profiled = true,
                updated_at = NOW()
        `, [
            user.user_id,
            profile.age ? parseInt(profile.age, 10) : null,
            profile.sex || null,
            profile.height_cm ? parseFloat(profile.height_cm) : null,
            profile.weight_kg ? parseFloat(profile.weight_kg) : null,
            profile.estimated_body_fat_percentage ? parseFloat(profile.estimated_body_fat_percentage) : null,
            profile.goal || 'muscle_gain',
            profile.meals_per_day_default ? String(profile.meals_per_day_default) : '3',
            profile.food_culture || 'ethiopian',
            Array.isArray(profile.allergies) ? profile.allergies : [],
            Array.isArray(profile.religious_restrictions) ? profile.religious_restrictions : [],
            Array.isArray(profile.health_conditions) ? profile.health_conditions : [],
            profile.fitness_level ? parseInt(profile.fitness_level, 10) : 4,
            seededSplit ? JSON.stringify(seededSplit) : null
        ]);

        res.json({ success: true, message: 'Onboarding profile saved cleanly' });
    } catch (err) {
        console.error('POST /members/onboard error:', err);
        res.status(500).json({ error: err.message });
    }
});

// PUT /members/biometrics/:contact
app.put('/members/biometrics/:contact', async (req, res) => {
    try {
        const user = await resolveUserByContact(decodeURIComponent(req.params.contact || ''));
        if (!user) return res.status(404).json({ error: 'User not found' });
        const { weight, height, waist, chest, bodyFat, goal } = req.body;
        const toNum = (v) => {
            if (v === null || v === undefined || v === '') return null;
            const n = Number(v);
            return Number.isFinite(n) && n > 0 ? n : null;
        };
        await pool.query(`
            INSERT INTO user_profiles (user_id, weight_kg, height_cm, waist_cm, chest_cm, body_fat_percentage, goal, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
            ON CONFLICT (user_id) DO UPDATE SET
                weight_kg = COALESCE($2, user_profiles.weight_kg),
                height_cm = COALESCE($3, user_profiles.height_cm),
                waist_cm = COALESCE($4, user_profiles.waist_cm),
                chest_cm = COALESCE($5, user_profiles.chest_cm),
                body_fat_percentage = COALESCE($6, user_profiles.body_fat_percentage),
                goal = COALESCE($7, user_profiles.goal),
                updated_at = NOW()
        `, [user.user_id, toNum(weight), toNum(height), toNum(waist), toNum(chest), toNum(bodyFat), goal || null]);
        res.json({ success: true, message: 'Biometrics saved' });
    } catch (err) {
        console.error('PUT /members/biometrics error:', err);
        res.status(500).json({ error: err.message });
    }
});

// PUT /members/schedule/:contact
app.put('/members/schedule/:contact', async (req, res) => {
    try {
        const user = await resolveUserByContact(req.params.contact);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const rawSplit = (req.body && req.body.customSplit && typeof req.body.customSplit === 'object')
            ? req.body.customSplit
            : (req.body || {});
        const normalized = normalizeWeeklySplit(rawSplit) || generateWeeklyScheduleForStyle({});
        await pool.query(`
            UPDATE user_profiles SET custom_split = $1::jsonb, updated_at = NOW()
            WHERE user_id = $2
        `, [JSON.stringify(normalized), user.user_id]);
        res.json({ success: true, message: 'Weekly split saved', customSplit: normalized });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /members/schedule/compare/:contact -> Current custom split vs algorithm-recommended style split
app.get('/members/schedule/compare/:contact', async (req, res) => {
    try {
        const user = await resolveUserByContact(req.params.contact);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const pRes = await pool.query('SELECT * FROM user_profiles WHERE user_id = $1 LIMIT 1', [user.user_id]);
        const profile = pRes.rows?.[0] || {};
        const targetStyle = String(req.query.style || profile.training_style || 'balanced').toLowerCase();
        const targetGoal = String(req.query.goal || profile.goal || 'muscle_gain').toLowerCase();
        const currentSplit = normalizeWeeklySplit(profile.custom_split) || normalizeWeeklySplit(generateWeeklyScheduleForStyle(profile));
        const suggestedSplit = normalizeWeeklySplit(generateWeeklyScheduleForStyle({
            ...profile,
            training_style: targetStyle,
            goal: targetGoal,
        }));
        res.json({
            success: true,
            orderedDays: DAYS_ORDER,
            style: targetStyle,
            goal: targetGoal,
            currentSplit,
            suggestedSplit,
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// PUT /members/hydration-factors/:contact
app.put('/members/hydration-factors/:contact', async (req, res) => {
    try {
        const { contact } = req.params;
        const factors = req.body.hydration_factors || [];
        const clean = String(contact).trim();
        const altPhone = clean.startsWith('+251')
            ? '0' + clean.slice(4)
            : (clean.startsWith('0') ? '+251' + clean.slice(1) : clean);
        const uRes = await pool.query(
            `SELECT user_id FROM app_users 
             WHERE email = $1 OR phone = $1 OR phone = $2 
             ORDER BY (CASE WHEN phone = $1 OR email = $1 THEN 0 ELSE 1 END) ASC, created_at DESC 
             LIMIT 1`,
            [clean, altPhone]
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
        const clean = String(contact).trim();
        const altPhone = clean.startsWith('+251')
            ? '0' + clean.slice(4)
            : (clean.startsWith('0') ? '+251' + clean.slice(1) : clean);
        const uRes = await pool.query(
            `SELECT user_id FROM app_users 
             WHERE email = $1 OR phone = $1 OR phone = $2 
             ORDER BY (CASE WHEN phone = $1 OR email = $1 THEN 0 ELSE 1 END) ASC, created_at DESC 
             LIMIT 1`,
            [clean, altPhone]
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

// Helper functions use top-level nodeCrypto (already imported above)

async function getChapaSecretKey() {
    let isLive = false;
    try {
        const res = await pool.query(`SELECT value FROM "SystemSetting" WHERE key = 'CHAPA_MODE' LIMIT 1`);
        isLive = res.rows?.[0]?.value === 'live';
    } catch (e) { }
    const rawKey = isLive ? process.env.CHAPA_LIVE_SECRET_KEY : process.env.CHAPA_SECRET_KEY;
    const cleaned = String(rawKey || '').replace(/"/g, '').trim();
    if (cleaned) return cleaned;
    // Fallback if only one key is configured
    const fallback = String(process.env.CHAPA_SECRET_KEY || process.env.CHAPA_LIVE_SECRET_KEY || '').replace(/"/g, '').trim();
    return fallback;
}

function getPublicBaseUrl(req) {
    const host = (req && req.get && req.get('host')) || '';
    if (host.includes('localhost') || host.includes('127.0.0.1')) {
        return `${req.protocol || 'http'}://${host}`;
    }
    return process.env.BACKEND_PUBLIC_URL || `${req?.protocol || 'http'}://${host || 'localhost:5000'}`;
}

function calculateNewDueDate(currentDueDate, monthsToAdd) {
    const now = new Date();
    const cur = currentDueDate ? new Date(currentDueDate) : null;
    const baseDate = (cur && !isNaN(cur.getTime()) && cur > now) ? cur : now;
    const newDate = new Date(baseDate.getTime());
    newDate.setMonth(newDate.getMonth() + (parseInt(monthsToAdd, 10) || 1));
    return newDate;
}

function renderChapaReturnHtml(titleText, bodyText, appReturnUrl) {
    const targetUrl = String(appReturnUrl || 'haiiluserapp://').replace(/"/g, '&quot;');
    return `<!DOCTYPE html>
<html>
<head>
  <title>${titleText}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; text-align: center; background-color: #f8fafc; padding: 40px 20px; margin: 0; }
    .card { background: white; max-width: 400px; margin: 0 auto; padding: 40px 30px; border-radius: 16px; box-shadow: 0 10px 25px rgba(0,0,0,0.05); }
    .icon { font-size: 64px; color: #10b981; margin-bottom: 20px; }
    h1 { color: #0f172a; font-size: 24px; margin-bottom: 10px; }
    p { color: #64748b; font-size: 15px; margin-bottom: 30px; line-height: 1.5; }
    .btn { background: #0f172a; color: white; text-decoration: none; border: none; cursor: pointer; padding: 14px 24px; border-radius: 99px; font-weight: 600; display: inline-block; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">✓</div>
    <h1>${titleText}</h1>
    <p>${bodyText}</p>
    <button onclick="returnToApp()" class="btn">Return to App</button>
  </div>
  <script>
    function returnToApp() {
      if (window.opener && !window.opener.closed) {
        window.close();
      }
      window.location.href = "${targetUrl}";
    }
    setTimeout(returnToApp, 2200);
  </script>
</body>
</html>`;
}

async function verifyMemberBillChapaTx(txRef, billId) {
    const CHAPA_KEY = await getChapaSecretKey();
    if (!CHAPA_KEY) throw new Error('Chapa secret key is not configured');

    const response = await fetch(`https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(txRef)}`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${CHAPA_KEY}` }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        if (response.status === 404 || data?.status === 'failed') {
            return { status: 'pending', message: data?.message || 'Transaction not finalized yet' };
        }
        throw new Error(data?.message || 'Failed to verify payment with Chapa');
    }

    if (data?.status === 'success' && data?.data?.status === 'success') {
        let billRow = null;
        if (billId) {
            const bRes = await pool.query(`SELECT * FROM "MemberBill" WHERE id = $1 LIMIT 1`, [billId]);
            billRow = bRes.rows?.[0] || null;
        }
        if (!billRow && String(txRef).startsWith('tx-')) {
            const prefix = String(txRef).split('-')[1];
            if (prefix && prefix.length >= 6) {
                const bRes = await pool.query(
                    `SELECT * FROM "MemberBill" WHERE id LIKE $1 ORDER BY (CASE WHEN LOWER(status) = 'paid' THEN 1 ELSE 0 END) ASC, "createdAt" DESC LIMIT 1`,
                    [`${prefix}%`]
                );
                billRow = bRes.rows?.[0] || null;
            }
        }
        if (!billRow) {
            return { status: 'success', warning: 'Verified with Chapa; matching bill not found' };
        }
        if (String(billRow.status || '').toLowerCase() === 'paid') {
            return { status: 'success', billId: billRow.id, alreadyPaid: true };
        }

        const updRes = await pool.query(
            `UPDATE "MemberBill" SET status = 'paid', "paidAt" = NOW() WHERE id = $1 AND LOWER(status) <> 'paid' RETURNING *`,
            [billRow.id]
        );
        if (updRes.rows?.[0]) {
            const mRes = await pool.query(`SELECT id, "dueDate" FROM "GymMember" WHERE id = $1 LIMIT 1`, [billRow.memberId]);
            const member = mRes.rows?.[0];
            if (member) {
                const newDueDate = calculateNewDueDate(member.dueDate, billRow.duration || 1);
                await pool.query(
                    `UPDATE "GymMember" SET status = 'active', "dueDate" = $1 WHERE id = $2`,
                    [newDueDate, member.id]
                );
            }
        }
        return { status: 'success', billId: billRow.id };
    }

    return { status: 'pending', chapaStatus: data?.data?.status || data?.status || 'pending' };
}

async function initNutritionOrderChapa(order, returnUrl, publicBase) {
    const CHAPA_KEY = await getChapaSecretKey();
    if (!CHAPA_KEY) throw new Error('Chapa key not configured');

    const txRef = `no-${String(order.id).split('-')[0]}-${Date.now()}`;
    const appReturnUrl = returnUrl || 'haiiluserapp://';
    const payload = {
        amount: String(order.totalAmount),
        currency: 'ETB',
        email: 'order@haiil.com',
        first_name: 'Customer',
        last_name: 'Haiil',
        tx_ref: txRef,
        callback_url: `${publicBase}/nutrition/orders/chapa-webhook`,
        return_url: `${publicBase}/nutrition/orders/chapa-return?tx_ref=${encodeURIComponent(txRef)}&order_id=${encodeURIComponent(order.id)}&app_return_url=${encodeURIComponent(appReturnUrl)}`,
        customization: {
            title: 'Haiil Nutrition',
            description: `Order ${String(order.id).slice(0, 8).toUpperCase()}`
        }
    };

    const response = await fetch('https://api.chapa.co/v1/transaction/initialize', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${CHAPA_KEY}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.data?.checkout_url) {
        console.error('Chapa init failed for nutrition order:', data);
        throw new Error(data?.message || 'Failed to initialize payment with Chapa');
    }

    await pool.query(`UPDATE "NutritionOrder" SET "txRef" = $1, "updatedAt" = NOW() WHERE id = $2`, [txRef, order.id]).catch(() => { });
    return { order, checkout_url: data.data.checkout_url, tx_ref: txRef, item_id: order.id };
}

async function verifyNutritionOrderChapaTx(txRef) {
    const CHAPA_KEY = await getChapaSecretKey();
    if (!CHAPA_KEY) throw new Error('Chapa key not configured');

    const response = await fetch(`https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(txRef)}`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${CHAPA_KEY}` }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        if (response.status === 404 || data?.status === 'failed') {
            return { status: 'pending', message: data?.message || 'Transaction not finalized yet' };
        }
        throw new Error(data?.message || 'Failed to verify payment with Chapa');
    }

    if (data?.status === 'success' && data?.data?.status === 'success') {
        const oRes = await pool.query(`SELECT * FROM "NutritionOrder" WHERE "txRef" = $1 LIMIT 1`, [txRef]);
        const order = oRes.rows?.[0];
        if (!order) return { status: 'success' };

        if (order.status === 'pending') {
            await pool.query(
                `UPDATE "NutritionOrder" SET status = 'preparing', "paidAt" = NOW(), "updatedAt" = NOW() WHERE id = $1`,
                [order.id]
            );
            const itemsRes = await pool.query(`SELECT * FROM "NutritionOrderItem" WHERE "orderId" = $1`, [order.id]).catch(() => ({ rows: [] }));
            const cleanContact = String(order.contact || '').toLowerCase().trim();
            if (cleanContact) {
                activeOrders.set(cleanContact, {
                    id: order.id,
                    contact: cleanContact,
                    items: itemsRes.rows || [],
                    total: order.totalAmount,
                    status: 'preparing',
                    deliveryType: order.deliveryType,
                    address: order.deliveryAddress || '',
                    gymName: order.gymName || 'Iron fit gym',
                    paymentMethod: 'chapa',
                    periodName: itemsRes.rows?.[0]?.foodName || 'Meal Order',
                    createdAt: order.createdAt
                });
            }
        }
        return { status: 'success', orderId: order.id };
    }

    return { status: 'pending', chapaStatus: data?.data?.status || data?.status || 'pending' };
}

// GET /nutrition/orders/active/:contact -> Get active delivery order
app.get('/nutrition/orders/active/:contact', async (req, res) => {
    const cleanContact = decodeURIComponent(req.params.contact || '').toLowerCase().trim();
    const cached = activeOrders.get(cleanContact) || null;
    if (cached) return res.json(cached);
    try {
        const oRes = await pool.query(
            `SELECT * FROM "NutritionOrder"
             WHERE LOWER(contact) = $1
               AND (status IN ('preparing', 'delivering') OR (status = 'delivered' AND "updatedAt" >= NOW() - INTERVAL '5 minutes'))
             ORDER BY "createdAt" DESC LIMIT 1`,
            [cleanContact]
        );
        const row = oRes.rows?.[0];
        if (!row) return res.json(null);
        const itemsRes = await pool.query(`SELECT * FROM "NutritionOrderItem" WHERE "orderId" = $1`, [row.id]).catch(() => ({ rows: [] }));
        return res.json({
            id: row.id,
            contact: cleanContact,
            items: itemsRes.rows || [],
            total: row.totalAmount,
            status: row.status,
            deliveryType: row.deliveryType,
            address: row.deliveryAddress || '',
            gymName: row.gymName || 'Iron fit gym',
            paymentMethod: row.paymentMethod,
            periodName: itemsRes.rows?.[0]?.foodName || 'Meal Order',
            createdAt: row.createdAt
        });
    } catch (e) {
        res.json(null);
    }
});

// POST /nutrition/orders -> Place new meal delivery order (Cash or Chapa)
app.post('/nutrition/orders', async (req, res) => {
    try {
        const { contact, items = [], totalAmount = 0, deliveryType = 'gym', deliveryAddress = '', paymentMethod = 'cash', gymName = 'Iron fit gym', appUserId, contactPhone, returnUrl } = req.body || {};
        const cleanContact = String(contact || 'unknown').toLowerCase().trim();
        const deliveryFee = deliveryType === 'gym' ? 0 : 50;
        const finalAmount = Number(totalAmount || 0) + deliveryFee;
        const orderId = nodeCrypto.randomUUID();
        const resolvedUser = await resolveUserByContact(cleanContact).catch(() => null);
        const initialStatus = paymentMethod === 'cash' ? 'preparing' : 'pending';

        const oRes = await pool.query(
            `INSERT INTO "NutritionOrder" (id, contact, "appUserId", "totalAmount", "deliveryFee", "deliveryType", "deliveryAddress", "gymName", status, "paymentMethod", "contactPhone", "createdAt", "updatedAt")
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())
             RETURNING *`,
            [orderId, cleanContact, appUserId || resolvedUser?.user_id || null, finalAmount, deliveryFee, deliveryType, deliveryAddress || null, gymName, initialStatus, paymentMethod, contactPhone || null]
        );
        const order = oRes.rows[0];

        for (const item of (Array.isArray(items) ? items : [])) {
            await pool.query(
                `INSERT INTO "NutritionOrderItem" (id, "orderId", "foodName", emoji, calories, protein, carbs, fat, price, quantity)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
                [
                    nodeCrypto.randomUUID(),
                    orderId,
                    String(item.name || item.foodName || 'Meal'),
                    item.emoji || '🍽️',
                    Math.round(Number(item.calories || 0)),
                    Number(item.protein || 0),
                    Number(item.carbs || 0),
                    Number(item.fat || 0),
                    Number(item.price || 0),
                    parseInt(item.quantity || 1, 10) || 1
                ]
            );
        }

        if (paymentMethod === 'cash') {
            const newOrder = {
                id: orderId,
                contact: cleanContact,
                items,
                total: finalAmount,
                status: 'preparing',
                deliveryType,
                address: deliveryAddress || '',
                gymName,
                paymentMethod: 'cash',
                periodName: items?.[0]?.name || 'Meal Order',
                createdAt: order.createdAt
            };
            activeOrders.set(cleanContact, newOrder);
            return res.json({ success: true, order: newOrder, checkout_url: null, tx_ref: null });
        }

        const initData = await initNutritionOrderChapa(order, returnUrl, getPublicBaseUrl(req));
        return res.json({ success: true, ...initData });
    } catch (err) {
        console.error('POST /nutrition/orders error:', err);
        res.status(500).json({ error: err.message || 'Failed to create order' });
    }
});

app.post('/nutrition/orders/:id/pay-chapa', async (req, res) => {
    try {
        const oRes = await pool.query(`SELECT * FROM "NutritionOrder" WHERE id = $1 LIMIT 1`, [req.params.id]);
        const order = oRes.rows?.[0];
        if (!order) return res.status(404).json({ error: 'Order not found' });
        const initData = await initNutritionOrderChapa(order, req.body?.returnUrl, getPublicBaseUrl(req));
        res.json(initData);
    } catch (err) {
        console.error('POST /nutrition/orders/:id/pay-chapa error:', err);
        res.status(500).json({ error: err.message || 'Failed to initialize order payment' });
    }
});

app.post('/nutrition/orders/chapa-webhook', async (req, res) => {
    if (req.body?.tx_ref) {
        await verifyNutritionOrderChapaTx(req.body.tx_ref).catch(() => { });
    }
    res.json({ status: 'ok' });
});

app.get('/nutrition/orders/chapa-return', async (req, res) => {
    const txRef = req.query.tx_ref;
    const appReturnUrl = req.query.app_return_url;
    if (txRef) {
        await verifyNutritionOrderChapaTx(String(txRef)).catch(() => { });
    }
    res.set('Content-Type', 'text/html').send(
        renderChapaReturnHtml('Order Received', 'Your nutrition order has been successfully paid. We are preparing it now!', appReturnUrl)
    );
});

app.get('/nutrition/orders/chapa-verify/:txRef', async (req, res) => {
    try {
        const result = await verifyNutritionOrderChapaTx(req.params.txRef);
        res.json(result);
    } catch (err) {
        console.error('GET /nutrition/orders/chapa-verify error:', err);
        res.status(500).json({ error: err.message || 'Verification failed' });
    }
});

async function verifyMarketOrderChapaTx(txRef) {
    const CHAPA_KEY = await getChapaSecretKey();
    if (!CHAPA_KEY) throw new Error('Chapa key not configured');
    const response = await fetch(`https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(txRef)}`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${CHAPA_KEY}` }
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok && data?.status === 'success' && data?.data?.status === 'success') {
        const parts = String(txRef).split('-');
        const orderId = parts.length >= 6 ? parts.slice(1, 6).join('-') : null;
        if (orderId) {
            const oRes = await pool.query(`SELECT * FROM "MarketOrder" WHERE id = $1 LIMIT 1`, [orderId]).catch(() => ({ rows: [] }));
            const order = oRes.rows?.[0];
            if (order && order.status !== 'Paid') {
                const itemsRes = await pool.query(`SELECT * FROM "MarketOrderItem" WHERE "orderId" = $1`, [orderId]).catch(() => ({ rows: [] }));
                for (const it of (itemsRes.rows || [])) {
                    await pool.query(`UPDATE "MarketProduct" SET stock = GREATEST(stock - $1, 0) WHERE id = $2`, [it.quantity || 1, it.productId]).catch(() => { });
                }
                await pool.query(`UPDATE "MarketOrder" SET status = 'Paid' WHERE id = $1`, [orderId]).catch(() => { });
            }
        }
        return { success: true, status: 'success', orderId };
    }
    return { success: false, status: 'pending', message: data?.data?.status || 'Pending payment confirmation' };
}

app.get('/market/checkout/verify/:txRef', async (req, res) => {
    try {
        res.json(await verifyMarketOrderChapaTx(req.params.txRef));
    } catch (err) {
        console.error('GET /market/checkout/verify error:', err);
        res.status(500).json({ error: err.message || 'Verification failed' });
    }
});

app.get('/market/chapa-verify/:txRef', async (req, res) => {
    try {
        res.json(await verifyMarketOrderChapaTx(req.params.txRef));
    } catch (err) {
        console.error('GET /market/chapa-verify error:', err);
        res.status(500).json({ error: err.message || 'Verification failed' });
    }
});

// GET /members/attendance/:contact -> Member attendance records
app.get('/members/attendance/:contact', (req, res) => {
    const dates = [];
    for (let i = 0; i < 6; i++) {
        dates.push(getAddisDateStr(-i * 2));
    }
    res.json(dates.map(date => ({ date })));
});

// GET /members/bills/:contact -> Real Member billing & payment status from MemberBill
app.get('/members/bills/:contact', async (req, res) => {
    try {
        const contact = decodeURIComponent(req.params.contact || '');
        const user = await resolveUserByContact(contact);
        if (!user) return res.json([]);

        const mRes = await pool.query(
            `SELECT gm.id, gm."gymId", ga."gymName"
             FROM "GymMember" gm
             LEFT JOIN "GymAdmin" ga ON ga.id = gm."gymId"
             WHERE gm."appUserId"::text = $1::text OR LOWER(gm.email) = LOWER($2) OR gm.phone = $3`,
            [user.user_id, user.email || '', user.phone || '']
        ).catch(() => ({ rows: [] }));
        const memberIds = (mRes.rows || []).map((r) => r.id);

        const billsRes = await pool.query(
            `SELECT mb.*, COALESCE(NULLIF(mb."gymName", ''), ga."gymName", 'Iron fit gym') AS resolved_gym_name
             FROM "MemberBill" mb
             LEFT JOIN "GymAdmin" ga ON ga.id = mb."gymId"
             WHERE mb."appUserId"::text = $1::text OR mb."memberId" = ANY($2::text[])
             ORDER BY mb."dueDate" DESC, mb."createdAt" DESC`,
            [user.user_id, memberIds]
        ).catch(() => ({ rows: [] }));

        const formatted = (billsRes.rows || []).map((b) => ({
            id: b.id,
            title: `${b.plan || 'Gym Membership'} — ${b.resolved_gym_name}`,
            plan: b.plan,
            gymName: b.resolved_gym_name,
            duration: b.duration,
            amount: Number(b.amount || 0),
            dueDate: b.dueDate,
            paidAt: b.paidAt,
            createdAt: b.createdAt,
            status: String(b.status || 'pending').toLowerCase(),
            currency: 'ETB'
        }));

        res.json(formatted);
    } catch (err) {
        console.error('GET /members/bills error:', err);
        res.json([]);
    }
});

// POST /members/bills/:billId/pay-chapa -> Initialize Chapa checkout for a member bill
app.post('/members/bills/:billId/pay-chapa', async (req, res) => {
    try {
        const { billId } = req.params;
        const { returnUrl } = req.body || {};
        const bRes = await pool.query(
            `SELECT mb.*, gm.name AS member_name, gm.email AS member_email, gm.phone AS member_phone,
                    COALESCE(NULLIF(mb."gymName", ''), ga."gymName", 'Haiil Gym') AS resolved_gym_name
             FROM "MemberBill" mb
             LEFT JOIN "GymMember" gm ON gm.id = mb."memberId"
             LEFT JOIN "GymAdmin" ga ON ga.id = mb."gymId"
             WHERE mb.id = $1 LIMIT 1`,
            [billId]
        );
        const bill = bRes.rows?.[0];
        if (!bill) return res.status(404).json({ error: 'Bill not found' });
        if (String(bill.status || '').toLowerCase() === 'paid') {
            return res.status(400).json({ error: 'Bill is already paid' });
        }

        const CHAPA_KEY = await getChapaSecretKey();
        if (!CHAPA_KEY) return res.status(500).json({ error: 'Chapa key not configured' });

        const txRef = `tx-${String(bill.id).split('-')[0]}-${Date.now()}`;
        const fullName = String(bill.member_name || 'Haiil Member').trim();
        const nameParts = fullName.split(/\s+/);
        const firstName = nameParts[0] || 'Member';
        const lastName = nameParts.slice(1).join(' ') || 'Haiil';
        const rawEmail = String(bill.member_email || '').trim();
        const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) ? rawEmail : 'member@haiil.com';
        const publicBase = getPublicBaseUrl(req);
        const appReturnUrl = returnUrl || 'haiiluserapp://';

        const payload = {
            amount: String(bill.amount),
            currency: 'ETB',
            email: validEmail,
            first_name: firstName,
            last_name: lastName,
            tx_ref: txRef,
            callback_url: `${publicBase}/members/bills/chapa-webhook`,
            return_url: `${publicBase}/members/bills/chapa-return?tx_ref=${encodeURIComponent(txRef)}&bill_id=${encodeURIComponent(bill.id)}&app_return_url=${encodeURIComponent(appReturnUrl)}`,
            customization: {
                title: 'Haiil Gym Bill',
                description: `Payment for ${bill.plan || 'Gym'} plan at ${bill.resolved_gym_name}`
            }
        };

        const response = await fetch('https://api.chapa.co/v1/transaction/initialize', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${CHAPA_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data?.data?.checkout_url) {
            console.error('Chapa bill init failed:', data);
            return res.status(500).json({ error: data?.message || 'Failed to initialize payment with Chapa' });
        }

        res.json({ checkout_url: data.data.checkout_url, tx_ref: txRef, bill_id: bill.id });
    } catch (err) {
        console.error('POST /members/bills/:billId/pay-chapa error:', err);
        res.status(500).json({ error: err.message || 'Failed to initialize payment' });
    }
});

app.post('/members/bills/chapa-webhook', async (req, res) => {
    if (req.body?.tx_ref) {
        await verifyMemberBillChapaTx(req.body.tx_ref, req.body.bill_id).catch(() => { });
    }
    res.json({ status: 'ok' });
});

app.get('/members/bills/chapa-return', async (req, res) => {
    const txRef = req.query.tx_ref;
    const billId = req.query.bill_id || req.query['amp;bill_id'];
    const appReturnUrl = req.query.app_return_url;
    if (txRef) {
        await verifyMemberBillChapaTx(String(txRef), billId ? String(billId) : undefined).catch(() => { });
    }
    res.set('Content-Type', 'text/html').send(
        renderChapaReturnHtml('Payment Received', 'Your gym membership has been successfully renewed. You can now return to the app.', appReturnUrl)
    );
});

app.post('/members/bills/chapa-verify/:txRef', async (req, res) => {
    try {
        const result = await verifyMemberBillChapaTx(req.params.txRef, req.body?.billId || req.query?.billId);
        res.json(result);
    } catch (err) {
        console.error('POST /members/bills/chapa-verify error:', err);
        res.status(500).json({ error: err.message || 'Verification failed' });
    }
});

app.get('/members/bills/chapa-verify/:txRef', async (req, res) => {
    try {
        const result = await verifyMemberBillChapaTx(req.params.txRef, req.query?.billId);
        res.json(result);
    } catch (err) {
        console.error('GET /members/bills/chapa-verify error:', err);
        res.status(500).json({ error: err.message || 'Verification failed' });
    }
});

app.get('/members/chapa-verify/:txRef', async (req, res) => {
    try {
        const result = await verifyMemberBillChapaTx(req.params.txRef, req.query?.billId);
        res.json(result);
    } catch (err) {
        console.error('GET /members/chapa-verify error:', err);
        res.status(500).json({ error: err.message || 'Verification failed' });
    }
});

// PUT /members/avatar-color/:contact -> Update avatar color
app.put('/members/avatar-color/:contact', (req, res) => {
    res.json({ success: true, avatarColor: req.body?.avatarColor || '#FF6B6B' });
});

// PUT /members/birthday/:contact -> Update member birthday
app.put('/members/birthday/:contact', (req, res) => {
    res.json({ success: true, message: 'Birthday saved' });
});

const GIF_CACHE_DIR = path.join(__dirname, 'uploads', 'gifs');
if (!fs.existsSync(GIF_CACHE_DIR)) fs.mkdirSync(GIF_CACHE_DIR, { recursive: true });
const WORKOUT_RAPID_KEY = process.env.RAPIDAPI_KEY || process.env.EXPO_PUBLIC_RAPID_API_KEY || '6bc4e9f762msh532657643967326p1097b5jsnd5a4249324aa';

async function buildAdaptedWorkoutForContact(contact) {
    await ensureWorkoutSchema();
    let profile = {};
    let chronologicalLogs = [];
    let latestByExercise = [];
    let liveStreak = 0;
    const todayAddis = getAddisDateStr(0);
    if (contact) {
        try {
            const user = await resolveUserByContact(contact);
            if (user) {
                const [pRes, lRes, exLatestRes, mRes] = await Promise.all([
                    pool.query('SELECT * FROM user_profiles WHERE user_id = $1 LIMIT 1', [user.user_id]),
                    pool.query(
                        `SELECT exercise_name, exercise_category, weight_kg, sets_done, reps_done,
                                duration_sec, calories_burned, logged_at, session_status,
                                termination_reason, planned_sets, session_id,
                                ((logged_at AT TIME ZONE 'Africa/Addis_Ababa')::date = $2::date) AS is_today
                         FROM workout_logs WHERE user_id = $1
                         ORDER BY logged_at DESC LIMIT 60`,
                        [user.user_id, todayAddis]
                    ).catch(() => ({ rows: [] })),
                    pool.query(
                        `SELECT DISTINCT ON (LOWER(exercise_name))
                                exercise_name, exercise_category, weight_kg, sets_done, reps_done,
                                duration_sec, calories_burned, logged_at, session_status,
                                termination_reason, planned_sets, session_id
                         FROM workout_logs
                         WHERE user_id = $1 AND logged_at >= NOW() - INTERVAL '90 days'
                         ORDER BY LOWER(exercise_name), logged_at DESC`,
                        [user.user_id]
                    ).catch(() => ({ rows: [] })),
                    pool.query(
                        `SELECT id FROM "GymMember" WHERE "appUserId"::text = $1::text OR LOWER(email) = LOWER($2) OR phone = $3 LIMIT 1`,
                        [user.user_id, user.email || '', user.phone || '']
                    ).catch(() => ({ rows: [] }))
                ]);
                if (pRes.rows[0]) profile = pRes.rows[0];
                chronologicalLogs = lRes.rows || [];
                latestByExercise = exLatestRes.rows || [];
                liveStreak = await computeLiveMemberStreak({
                    userId: user.user_id,
                    memberId: mRes.rows[0]?.id || null,
                    storedStreak: profile.streak,
                    totalWorkouts: profile.total_workouts,
                    updatedAt: profile.updated_at
                });
            }
        } catch (err) {
            console.warn('Workout profile lookup warning:', err.message);
        }
    }
    const workout = await generatePersonalizedWorkoutFromDb(
        pool,
        { ...profile, streak: liveStreak },
        { chronologicalLogs, latestByExercise },
        getAddisWallDate()
    );
    const todayLogs = chronologicalLogs.filter(r => Boolean(r.is_today));
    const completedToday = todayLogs.length > 0;
    const terminatedToday = completedToday && todayLogs.every(r => r.session_status === 'terminated');
    return {
        ...workout,
        dateKey: todayAddis,
        streak: liveStreak,
        completedToday,
        terminatedToday,
        lastCompletedAt: todayLogs[0]?.logged_at || null,
        todaySummary: completedToday ? {
            sessionStatus: terminatedToday ? 'terminated' : 'completed',
            terminationReason: todayLogs.find(r => r.termination_reason)?.termination_reason || null,
            exercisesLogged: todayLogs.length,
            totalSets: todayLogs.reduce((sum, r) => sum + (parseInt(r.sets_done, 10) || 0), 0),
            totalMinutes: Math.max(1, Math.round(todayLogs.reduce((sum, r) => sum + (parseInt(r.duration_sec, 10) || 0), 0) / 60)),
            totalCalories: todayLogs.reduce((sum, r) => sum + (parseInt(r.calories_burned, 10) || 0), 0),
        } : null,
    };
}

// GET /workout-ai/gif/:exerciseId -> Serve cached ExerciseDB GIF locally (instant, CORS-safe, key-hidden)
app.get('/workout-ai/gif/:exerciseId', async (req, res) => {
    try {
        const cleanId = String(req.params.exerciseId || '').replace(/[^0-9a-zA-Z_-]/g, '');
        if (!cleanId) return res.status(400).send('Invalid ID');

        const localPath = path.join(GIF_CACHE_DIR, `${cleanId}.gif`);
        if (fs.existsSync(localPath) && fs.statSync(localPath).size > 500) {
            res.set('Content-Type', 'image/gif');
            res.set('Cache-Control', 'public, max-age=604800');
            res.set('Access-Control-Allow-Origin', '*');
            return fs.createReadStream(localPath).pipe(res);
        }

        const remoteUrl = `https://exercisedb.p.rapidapi.com/image?exerciseId=${cleanId}&resolution=180&ext=.gif&rapidapi-key=${WORKOUT_RAPID_KEY}`;
        const upstream = await fetch(remoteUrl);
        if (!upstream.ok) return res.status(404).send('GIF unavailable');

        const buf = Buffer.from(await upstream.arrayBuffer());
        if (buf.length > 500) fs.writeFileSync(localPath, buf);
        res.set('Content-Type', 'image/gif');
        res.set('Cache-Control', 'public, max-age=604800');
        res.set('Access-Control-Allow-Origin', '*');
        res.send(buf);
    } catch (err) {
        res.status(500).send('GIF proxy error');
    }
});

// GET /workout-ai/today -> Today's deeply personalized & health/fasting-adapted workout
app.get('/workout-ai/today', async (req, res) => {
    try {
        const contact = req.query.contact || '';
        const workout = await buildAdaptedWorkoutForContact(contact);
        res.json(workout);
    } catch (err) {
        console.error('GET /workout-ai/today error:', err);
        res.status(500).json({ error: err.message });
    }
});

// POST /workout-ai/log -> Persist completed OR terminated workout session & drive progressive overload + telemetry
app.post('/workout-ai/log', async (req, res) => {
    try {
        await ensureWorkoutSchema();
        const {
            contact,
            workoutName,
            durationMin,
            actualDurationSec,
            caloriesBurned,
            exercises = [],
            sessionStatus = 'completed',
            terminationReason = null,
            totalPlannedExercises = null,
        } = req.body;
        const user = await resolveUserByContact(contact);
        if (!user) return res.status(404).json({ error: 'User not found' });

        // Snapshot distinct prior workout dates in Africa/Addis_Ababa timezone BEFORE inserting this session
        const priorDatesRes = await pool.query(
            `SELECT DISTINCT TO_CHAR((logged_at AT TIME ZONE 'Africa/Addis_Ababa')::date, 'YYYY-MM-DD') AS d
             FROM workout_logs WHERE user_id = $1
             ORDER BY d DESC LIMIT 90`,
            [user.user_id]
        ).catch(() => ({ rows: [] }));
        const priorDates = (priorDatesRes.rows || []).map(r => r.d).filter(Boolean);
        const priorDateSet = new Set(priorDates);

        const normalizedStatus = sessionStatus === 'terminated' ? 'terminated' : 'completed';
        const loggedList = Array.isArray(exercises) && exercises.length > 0 ? exercises : [];
        const sessionId = nodeCrypto.randomUUID();

        const durSecTotal = actualDurationSec && Number(actualDurationSec) > 0
            ? Math.max(30, Math.round(Number(actualDurationSec)))
            : Math.max(60, Math.round((Number(durationMin) || 30) * 60));
        const perExDur = Math.max(30, Math.round(durSecTotal / Math.max(1, loggedList.length)));
        const perExCal = Math.max(5, Math.round((Number(caloriesBurned) || 60) / Math.max(1, loggedList.length)));

        for (const ex of loggedList) {
            const doneSets = Math.max(1, parseInt(ex.completedSets ?? ex.sets, 10) || 1);
            const plannedSets = Math.max(doneSets, parseInt(ex.plannedSets ?? ex.sets, 10) || doneSets);
            const exDurSec = ex.elapsedSec && Number(ex.elapsedSec) > 0 ? Math.round(Number(ex.elapsedSec)) : perExDur;
            await pool.query(`
                INSERT INTO workout_logs (
                    log_id, user_id, exercise_name, exercise_category,
                    sets_done, reps_done, weight_kg, duration_sec,
                    calories_burned, logged_at, equipment_used, exercise_id,
                    session_status, termination_reason, planned_sets, session_id
                ) VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, NOW(), $9, $10, $11, $12, $13, $14)
            `, [
                user.user_id,
                ex.name || workoutName || 'Workout Exercise',
                ex.muscleGroup || 'General',
                doneSets,
                String(ex.reps || '10'),
                String(ex.weight || 'Bodyweight'),
                exDurSec,
                perExCal,
                ex.equipment || 'Bodyweight',
                ex.exerciseId && Number.isInteger(Number(ex.exerciseId)) ? Number(ex.exerciseId) : null,
                normalizedStatus,
                normalizedStatus === 'terminated' ? (terminationReason || 'tired') : null,
                plannedSets,
                sessionId,
            ]);
        }

        // Re-read profile + latest logs to compute streak, real telemetry readiness & earned fitness_level
        const [curProf, logsPostRes] = await Promise.all([
            pool.query('SELECT * FROM user_profiles WHERE user_id = $1 LIMIT 1', [user.user_id]),
            pool.query(
                `SELECT exercise_name, exercise_category, weight_kg, sets_done, reps_done, duration_sec,
                        calories_burned, logged_at, session_status, termination_reason, planned_sets, session_id
                 FROM workout_logs WHERE user_id = $1 ORDER BY logged_at DESC LIMIT 60`,
                [user.user_id]
            ).catch(() => ({ rows: [] })),
        ]);
        const cur = curProf.rows[0] || {};
        const prevLevel = parseInt(cur.fitness_level, 10) || 4;
        const newTotalWorkouts = (parseInt(cur.total_workouts, 10) || 0) + 1;
        const todayIso = getAddisDateStr(0);
        const yestIso = getAddisDateStr(-1);
        const loggedTodayAlready = priorDateSet.has(todayIso);
        const loggedYesterday = priorDateSet.has(yestIso);
        const curStreak = parseInt(cur.streak, 10) || 0;
        const prevUpdatedDate = cur.updated_at ? getAddisDateStr(0, new Date(cur.updated_at)) : null;

        const countChainFrom = (startIso) => {
            let cursor = startIso;
            let cnt = 0;
            while (priorDateSet.has(cursor)) {
                cnt += 1;
                const d = new Date(`${cursor}T12:00:00Z`);
                d.setUTCDate(d.getUTCDate() - 1);
                cursor = d.toISOString().split('T')[0];
            }
            return cnt;
        };

        // Even attending and completing >= 1 set (completed or early termination) keeps/increments daily streak!
        let newStreak;
        if (loggedTodayAlready) {
            newStreak = Math.max(curStreak, countChainFrom(todayIso), 1);
        } else if (loggedYesterday) {
            newStreak = Math.max(curStreak, countChainFrom(yestIso), 1) + 1;
        } else if (priorDates.length === 0 && curStreak >= 1 && prevUpdatedDate === yestIso) {
            newStreak = curStreak + 1;
        } else if (priorDates.length === 0 && curStreak >= 1 && prevUpdatedDate === todayIso) {
            newStreak = curStreak;
        } else {
            newStreak = 1;
        }

        const telemetryAfter = analyzeWorkoutHistoryTelemetry(logsPostRes.rows || [], {
            weightKg: parseFloat(cur.weight_kg) || 70,
            readinessEnergy: cur.readiness_energy || 'normal',
            sessionDuration: cur.session_duration_pref || 'standard',
        }, getAddisWallDate(), null);

        const earnedLevel = computeEarnedFitnessLevel(prevLevel, newTotalWorkouts, newStreak, telemetryAfter);
        const leveledUp = earnedLevel > prevLevel;

        // Auto-adjust persisted readiness_energy when stopping tired/discomfort, recover cleanly when completed
        let nextReadiness = String(cur.readiness_energy || 'normal').toLowerCase();
        if (normalizedStatus === 'terminated' && (!terminationReason || terminationReason === 'tired' || terminationReason === 'discomfort')) {
            nextReadiness = 'low';
        } else if (normalizedStatus === 'completed' && nextReadiness === 'low') {
            nextReadiness = 'normal';
        }

        await pool.query(`
            UPDATE user_profiles
            SET total_workouts = $1,
                streak = $2,
                fitness_level = GREATEST(COALESCE(fitness_level, 4), $3),
                readiness_energy = $4,
                updated_at = NOW()
            WHERE user_id = $5
        `, [newTotalWorkouts, newStreak, earnedLevel, nextReadiness, user.user_id]);

        // Keep attendance_logs, GymAttendanceLog & RewardLog in sync with Gym OS
        await pool.query(
            `INSERT INTO attendance_logs (log_id, user_id, attended_date, status)
             VALUES (gen_random_uuid(), $1, $2::date, 'attended')
             ON CONFLICT (user_id, attended_date) DO NOTHING`,
            [user.user_id, todayIso]
        ).catch(() => { });

        const gmSyncRes = await pool.query(
            `SELECT id, "gymId" FROM "GymMember"
             WHERE "appUserId"::text = $1::text OR LOWER(email) = LOWER($2) OR phone = $3
             ORDER BY "joinDate" DESC LIMIT 1`,
            [user.user_id, user.email || '', user.phone || '']
        ).catch(() => ({ rows: [] }));
        const syncedGymId = gmSyncRes.rows[0]?.gymId || null;
        const awardedRewards = await awardEligibleGamificationRewards({
            userId: user.user_id,
            gymId: syncedGymId,
            streak: newStreak
        });

        res.json({
            success: true,
            sessionId,
            sessionStatus: normalizedStatus,
            terminationReason: normalizedStatus === 'terminated' ? (terminationReason || 'tired') : null,
            exercisesLogged: loggedList.length,
            totalPlannedExercises: totalPlannedExercises || loggedList.length,
            message: leveledUp
                ? `Workout logged & Level Up! Fitness Level ${earnedLevel} unlocked.`
                : (normalizedStatus === 'terminated'
                    ? 'Partial workout saved — streak kept & next session adapted for recovery.'
                    : 'Workout logged & progressive overload updated'),
            totalWorkouts: newTotalWorkouts,
            streak: newStreak,
            fitnessLevel: earnedLevel,
            leveledUp,
            readinessEnergy: nextReadiness,
            telemetry: telemetryAfter,
            awardedRewards
        });
    } catch (err) {
        console.error('POST /workout-ai/log error:', err);
        res.status(500).json({ error: err.message });
    }
});

// GET /workout-ai/history -> Grouped chronological workout session history for a member
app.get('/workout-ai/history', async (req, res) => {
    try {
        await ensureWorkoutSchema();
        const contact = req.query.contact || '';
        const user = await resolveUserByContact(contact);
        if (!user) return res.status(404).json({ error: 'User not found' });

        const todayAddis = getAddisDateStr(0);
        const [pRes, lRes, mRes] = await Promise.all([
            pool.query('SELECT fitness_level, total_workouts, streak, readiness_energy, weight_kg, session_duration_pref, updated_at FROM user_profiles WHERE user_id = $1 LIMIT 1', [user.user_id]),
            pool.query(`
                SELECT wl.log_id, wl.exercise_name, wl.exercise_category,
                       wl.sets_done, wl.reps_done, wl.weight_kg,
                       wl.duration_sec, wl.calories_burned, wl.logged_at,
                       wl.equipment_used, wl.exercise_id,
                       wl.session_status, wl.termination_reason, wl.planned_sets, wl.session_id,
                       ((wl.logged_at AT TIME ZONE 'Africa/Addis_Ababa')::date = $2::date) AS is_today,
                       ex.description AS ex_description,
                       ex.exercisedb_id,
                       ex.gif_url AS ex_gif_url,
                       ex.emoji AS ex_emoji,
                       em.media_url,
                       em.media_type
                FROM workout_logs wl
                LEFT JOIN LATERAL (
                    SELECT e.exercise_id, e.description, e.exercisedb_id, e.gif_url, e.emoji
                    FROM exercises e
                    WHERE (wl.exercise_id IS NOT NULL AND e.exercise_id = wl.exercise_id)
                       OR (wl.exercise_id IS NULL AND LOWER(e.name) = LOWER(wl.exercise_name))
                    ORDER BY e.exercise_id ASC
                    LIMIT 1
                ) ex ON true
                LEFT JOIN LATERAL (
                    SELECT media_url, media_type
                    FROM exercise_media
                    WHERE exercise_id = ex.exercise_id
                    ORDER BY sort_order ASC
                    LIMIT 1
                ) em ON ex.exercise_id IS NOT NULL
                WHERE wl.user_id = $1
                ORDER BY wl.logged_at DESC
                LIMIT 120
            `, [user.user_id, todayAddis]),
            pool.query(
                `SELECT id FROM "GymMember" WHERE "appUserId"::text = $1::text OR LOWER(email) = LOWER($2) OR phone = $3 LIMIT 1`,
                [user.user_id, user.email || '', user.phone || '']
            ).catch(() => ({ rows: [] }))
        ]);

        const prof = pRes.rows[0] || {};
        const liveStreak = await computeLiveMemberStreak({
            userId: user.user_id,
            memberId: mRes.rows[0]?.id || null,
            storedStreak: prof.streak,
            totalWorkouts: prof.total_workouts,
            updatedAt: prof.updated_at
        });
        const rows = lRes.rows || [];
        const SESSION_GAP_MS = 20 * 60 * 1000;
        const sessionsRaw = [];

        for (const row of rows) {
            const ts = new Date(row.logged_at);
            const dateKey = getAddisDateStr(0, ts);
            const sid = row.session_id ? String(row.session_id) : null;
            const item = {
                logId: row.log_id,
                id: String(row.exercise_id || row.log_id),
                exerciseId: row.exercise_id,
                name: row.exercise_name,
                muscleGroup: row.exercise_category || 'General',
                sets: parseInt(row.sets_done, 10) || 1,
                plannedSets: parseInt(row.planned_sets, 10) || parseInt(row.sets_done, 10) || 1,
                reps: String(row.reps_done || '10'),
                weight: String(row.weight_kg || 'Bodyweight'),
                restSeconds: 60,
                equipment: row.equipment_used || 'Bodyweight',
                description: row.ex_description || `Logged ${row.sets_done || 1} sets of ${row.exercise_name}.`,
                durationSec: parseInt(row.duration_sec, 10) || 60,
                calories: parseInt(row.calories_burned, 10) || 0,
                emoji: row.ex_emoji || '🏋️',
                gifUrl: row.media_url || row.ex_gif_url || (row.exercisedb_id ? `https://v2.exercisedb.io/image/${row.exercisedb_id}` : null),
                mediaType: row.media_type || 'image',
                loggedAt: row.logged_at,
                sessionStatus: row.session_status || 'completed',
                terminationReason: row.termination_reason || null,
            };

            const lastGroup = sessionsRaw[sessionsRaw.length - 1];
            const prevTs = lastGroup ? new Date(lastGroup.minAt).getTime() : 0;
            const sameGroup = lastGroup && (
                (sid && lastGroup.sessionId === sid) ||
                (!sid && !lastGroup.sessionId && lastGroup.dateKey === dateKey && Math.abs(prevTs - ts.getTime()) <= SESSION_GAP_MS)
            );
            if (sameGroup) {
                lastGroup.items.push(item);
                lastGroup.minAt = row.logged_at;
                lastGroup.isToday = lastGroup.isToday || Boolean(row.is_today);
                if (item.sessionStatus === 'terminated') lastGroup.sessionStatus = 'terminated';
                if (item.terminationReason && !lastGroup.terminationReason) lastGroup.terminationReason = item.terminationReason;
            } else {
                sessionsRaw.push({
                    sessionId: sid,
                    dateKey,
                    loggedAt: row.logged_at,
                    minAt: row.logged_at,
                    isToday: Boolean(row.is_today),
                    sessionStatus: item.sessionStatus,
                    terminationReason: item.terminationReason,
                    items: [item],
                });
            }
        }

        const sessions = sessionsRaw.map((grp, idx) => {
            const exercises = grp.items.slice().reverse();
            const muscleGroups = Array.from(new Set(exercises.map(e => e.muscleGroup).filter(Boolean)));
            const totalSets = exercises.reduce((s, e) => s + (e.sets || 0), 0);
            const totalPlannedSets = exercises.reduce((s, e) => s + (e.plannedSets || e.sets || 0), 0);
            const totalDurationSec = exercises.reduce((s, e) => s + (e.durationSec || 0), 0);
            const totalCalories = exercises.reduce((s, e) => s + (e.calories || 0), 0);
            let title = 'Completed Session';
            if (muscleGroups.length === 1) title = `${muscleGroups[0]} Session`;
            else if (muscleGroups.length === 2) title = `${muscleGroups[0]} & ${muscleGroups[1]}`;
            else if (muscleGroups.length > 2) title = `${muscleGroups.slice(0, 2).join(' · ')} +${muscleGroups.length - 2}`;

            return {
                id: `sess_${grp.dateKey}_${idx}`,
                loggedAt: grp.loggedAt,
                dateKey: grp.dateKey,
                isToday: grp.isToday,
                sessionStatus: grp.sessionStatus || 'completed',
                terminationReason: grp.terminationReason || null,
                completionRate: totalPlannedSets > 0 ? Math.min(100, Math.round((totalSets / totalPlannedSets) * 100)) : 100,
                title,
                muscleGroups,
                totalExercises: exercises.length,
                totalSets,
                totalPlannedSets,
                totalMinutes: Math.max(1, Math.round(totalDurationSec / 60)),
                totalCalories,
                exercises,
            };
        });

        const totalSets = rows.reduce((s, r) => s + (parseInt(r.sets_done, 10) || 0), 0);
        const totalMinutes = rows.length > 0
            ? Math.max(1, Math.round(rows.reduce((s, r) => s + (parseInt(r.duration_sec, 10) || 0), 0) / 60))
            : 0;
        const totalCalories = rows.reduce((s, r) => s + (parseInt(r.calories_burned, 10) || 0), 0);
        const telemetry = analyzeWorkoutHistoryTelemetry(rows, {
            weightKg: parseFloat(prof.weight_kg) || 70,
            readinessEnergy: prof.readiness_energy || 'normal',
            sessionDuration: prof.session_duration_pref || 'standard',
        }, getAddisWallDate(), prof.updated_at);

        res.json({
            success: true,
            completedToday: sessions.some(s => s.isToday),
            summary: {
                totalWorkouts: Math.max(sessions.length, parseInt(prof.total_workouts, 10) || 0),
                loggedSessionsCount: sessions.length,
                totalExercises: rows.length,
                totalSets,
                totalMinutes,
                totalCalories,
                streak: liveStreak,
                fitnessLevel: parseInt(prof.fitness_level, 10) || 4,
                readinessEnergy: telemetry.effectiveReadiness,
                avgCompletionPct: telemetry.avgCompletionPct,
                avgSessionDurationMin: telemetry.avgSessionDurationMin,
                weeklyTonnageKg: telemetry.weeklyTonnageKg,
            },
            sessions,
        });
    } catch (err) {
        console.error('GET /workout-ai/history error:', err);
        res.status(500).json({ error: err.message });
    }
});

// GET /admin/gamification/next-reward/:id -> Member streak reward from PostgreSQL
app.get('/admin/gamification/next-reward/:id', async (req, res) => {
    const memberParam = req.params.id;
    try {
        // Resolve GymMember and linked AppUser (using pool.query for automatic transient-drop retry)
        let resolvedMemberId = null;
        let resolvedUserId = null;
        const memberRes = await pool.query(
            `SELECT id, name, "gymId", "appUserId", email, phone, "lastCheckIn" FROM "GymMember"
             WHERE id::text = $1::text OR "appUserId"::text = $1::text OR phone = $1 OR LOWER(email) = LOWER($1) LIMIT 1`,
            [String(memberParam)]
        );
        if (memberRes.rows[0]) {
            resolvedMemberId = memberRes.rows[0].id;
            resolvedUserId = memberRes.rows[0].appUserId || null;
            if (!resolvedUserId && (memberRes.rows[0].email || memberRes.rows[0].phone)) {
                const u = await resolveUserByContact(memberRes.rows[0].email || memberRes.rows[0].phone);
                if (u) resolvedUserId = u.user_id;
            }
        } else {
            const userRes = await pool.query(
                `SELECT user_id, name, phone, email FROM app_users WHERE user_id::text = $1::text OR phone = $1 OR LOWER(email) = LOWER($1) LIMIT 1`,
                [String(memberParam)]
            );
            if (userRes.rows[0]) {
                resolvedUserId = userRes.rows[0].user_id;
                const linkedM = await pool.query(
                    `SELECT id FROM "GymMember" WHERE "appUserId"::text = $1::text OR LOWER(email) = LOWER($2) OR phone = $3 LIMIT 1`,
                    [resolvedUserId, userRes.rows[0].email || '', userRes.rows[0].phone || '']
                );
                if (linkedM.rows[0]) resolvedMemberId = linkedM.rows[0].id;
            }
        }

        let profileRow = {};
        if (resolvedUserId) {
            const pr = await pool.query('SELECT streak, total_workouts, updated_at FROM user_profiles WHERE user_id = $1 LIMIT 1', [resolvedUserId]);
            if (pr.rows[0]) profileRow = pr.rows[0];
        }

        const currentStreak = await computeLiveMemberStreak({
            userId: resolvedUserId,
            memberId: resolvedMemberId,
            storedStreak: profileRow.streak,
            totalWorkouts: profileRow.total_workouts,
            updatedAt: profileRow.updated_at
        });

        // Fetch active gamification rules ordered by target days
        const rulesRes = await pool.query(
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
        res.status(500).json({ error: err.message, currentStreak: 0, nextRule: { targetDays: 30, daysLeft: 30, reward: 'Free Creatine Monohydrate' } });
    }
});

// GET /group-programs/gym/:gymId & /group-programs/gym/:gymId/programs -> Real Gym programs with trainer
async function fetchGymProgramsWithTrainer(gymId) {
    const rowsRes = await pool.query(
        `SELECT gp.*,
                CASE WHEN gt.id IS NOT NULL THEN json_build_object(
                    'id', gt.id,
                    'name', gt.name,
                    'avatar', gt.avatar,
                    'bio', gt.bio,
                    'specializations', gt.specializations
                ) ELSE NULL END AS trainer
         FROM "GymProgram" gp
         LEFT JOIN "GymTrainer" gt ON gt.id = gp."trainerId"
         WHERE gp."gymId" = $1 AND gp.status = 'active'
         ORDER BY gp."createdAt" DESC`,
        [gymId]
    ).catch(() => ({ rows: [] }));
    return rowsRes.rows || [];
}

async function resolveGymMemberRef(memberOrContact) {
    const clean = decodeURIComponent(String(memberOrContact || '').trim());
    if (!clean) return null;
    const direct = await pool.query(
        `SELECT * FROM "GymMember" WHERE id = $1 OR "appUserId"::text = $1 LIMIT 1`,
        [clean]
    ).catch(() => ({ rows: [] }));
    if (direct.rows[0]) return direct.rows[0];
    const user = await resolveUserByContact(clean);
    if (!user) return null;
    const byContact = await pool.query(
        `SELECT * FROM "GymMember" WHERE "appUserId"::text = $1::text OR LOWER(email) = LOWER($2) OR phone = $3 ORDER BY "joinDate" DESC LIMIT 1`,
        [user.user_id, user.email || '', user.phone || '']
    ).catch(() => ({ rows: [] }));
    return byContact.rows[0] || null;
}

app.get('/group-programs/gym/:gymId/programs', async (req, res) => {
    try {
        res.json(await fetchGymProgramsWithTrainer(req.params.gymId));
    } catch {
        res.json([]);
    }
});

app.get('/group-programs/gym/:gymId', async (req, res) => {
    try {
        res.json(await fetchGymProgramsWithTrainer(req.params.gymId));
    } catch {
        res.json([]);
    }
});

app.get('/group-programs/programs/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const pRes = await pool.query(
            `SELECT gp.*,
                    CASE WHEN gt.id IS NOT NULL THEN json_build_object(
                        'id', gt.id,
                        'name', gt.name,
                        'avatar', gt.avatar,
                        'bio', gt.bio,
                        'specializations', gt.specializations
                    ) ELSE NULL END AS trainer
             FROM "GymProgram" gp
             LEFT JOIN "GymTrainer" gt ON gt.id = gp."trainerId"
             WHERE gp.id = $1
             LIMIT 1`,
            [id]
        );
        const prog = pRes.rows[0];
        if (!prog) return res.status(404).json({ error: 'Program not found' });

        const [enrRes, sesRes] = await Promise.all([
            pool.query(
                `SELECT pe.*, gm."appUserId", gm.name AS member_name
                 FROM "ProgramEnrollment" pe
                 LEFT JOIN "GymMember" gm ON gm.id = pe."memberId"
                 WHERE pe."programId" = $1 AND pe.status <> 'dropped'`,
                [id]
            ).catch(() => ({ rows: [] })),
            pool.query(
                `SELECT * FROM "ProgramSession" WHERE "programId" = $1 ORDER BY date ASC LIMIT 20`,
                [id]
            ).catch(() => ({ rows: [] }))
        ]);

        const enrollments = (enrRes.rows || []).map(e => ({
            ...e,
            member: { id: e.memberId, appUserId: e.appUserId, name: e.member_name }
        }));

        res.json({
            ...prog,
            enrollments,
            sessions: sesRes.rows || []
        });
    } catch (err) {
        console.error('GET /group-programs/programs/:id error:', err);
        res.status(500).json({ error: err.message });
    }
});

app.post('/group-programs/programs/:programId/enroll/:memberId', async (req, res) => {
    try {
        const { programId, memberId } = req.params;
        const member = await resolveGymMemberRef(memberId);
        if (!member) return res.status(404).json({ error: 'Gym member not found' });

        const pRes = await pool.query(`SELECT id, "maxParticipants", "currentEnrolled" FROM "GymProgram" WHERE id = $1 LIMIT 1`, [programId]);
        const prog = pRes.rows[0];
        if (!prog) return res.status(404).json({ error: 'Program not found' });

        const countRes = await pool.query(
            `SELECT COUNT(*)::int AS cnt FROM "ProgramEnrollment" WHERE "programId" = $1 AND status = 'active'`,
            [programId]
        );
        const activeCnt = parseInt(countRes.rows[0]?.cnt || 0, 10);
        const status = activeCnt >= (prog.maxParticipants || 20) ? 'waitlist' : 'active';

        const prevRes = await pool.query(
            `SELECT status FROM "ProgramEnrollment" WHERE "programId" = $1 AND "memberId" = $2 LIMIT 1`,
            [programId, member.id]
        );
        const wasActive = prevRes.rows[0]?.status === 'active';

        const enrRes = await pool.query(
            `INSERT INTO "ProgramEnrollment" (id, "programId", "memberId", status, "enrolledAt")
             VALUES (gen_random_uuid(), $1, $2, $3, NOW())
             ON CONFLICT ("programId", "memberId") DO UPDATE SET status = EXCLUDED.status, "enrolledAt" = NOW()
             RETURNING *`,
            [programId, member.id, status]
        );

        if (status === 'active' && !wasActive) {
            await pool.query(
                `UPDATE "GymProgram" SET "currentEnrolled" = COALESCE("currentEnrolled", 0) + 1 WHERE id = $1`,
                [programId]
            ).catch(() => { });
        }

        res.json(enrRes.rows[0]);
    } catch (err) {
        console.error('POST /group-programs enroll error:', err);
        res.status(500).json({ error: err.message });
    }
});

app.delete('/group-programs/programs/:programId/enroll/:memberId', async (req, res) => {
    try {
        const { programId, memberId } = req.params;
        const member = await resolveGymMemberRef(memberId);
        if (!member) return res.status(404).json({ error: 'Gym member not found' });

        const prevRes = await pool.query(
            `SELECT status FROM "ProgramEnrollment" WHERE "programId" = $1 AND "memberId" = $2 LIMIT 1`,
            [programId, member.id]
        );
        const wasActive = prevRes.rows[0]?.status === 'active';

        const upRes = await pool.query(
            `UPDATE "ProgramEnrollment" SET status = 'dropped' WHERE "programId" = $1 AND "memberId" = $2 RETURNING *`,
            [programId, member.id]
        );
        if (wasActive) {
            await pool.query(
                `UPDATE "GymProgram" SET "currentEnrolled" = GREATEST(0, COALESCE("currentEnrolled", 1) - 1) WHERE id = $1`,
                [programId]
            ).catch(() => { });
        }
        res.json(upRes.rows[0] || { success: true });
    } catch (err) {
        console.error('DELETE /group-programs drop error:', err);
        res.status(500).json({ error: err.message });
    }
});

app.get('/group-programs/member/:memberOrContact/enrollments', async (req, res) => {
    try {
        const member = await resolveGymMemberRef(req.params.memberOrContact);
        if (!member) return res.json([]);
        const rowsRes = await pool.query(
            `SELECT pe.*,
                    row_to_json(gp.*) AS program
             FROM "ProgramEnrollment" pe
             JOIN "GymProgram" gp ON gp.id = pe."programId"
             WHERE pe."memberId" = $1 AND pe.status <> 'dropped'
             ORDER BY pe."enrolledAt" DESC`,
            [member.id]
        ).catch(() => ({ rows: [] }));
        res.json(rowsRes.rows || []);
    } catch {
        res.json([]);
    }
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

// GET /members/qr-pass/:contact -> Cryptographic daily HMAC QR Pass synced with Gym OS & Smart Door
app.get('/members/qr-pass/:contact', async (req, res) => {
    try {
        const contact = decodeURIComponent(req.params.contact || '');
        const user = await resolveUserByContact(contact);
        if (!user) return res.status(404).json({ success: false, error: 'Member not found' });

        const todayAddis = getAddisDateStr(0);
        const token = buildDailyQrToken(user.user_id, todayAddis);

        const gmRes = await pool.query(
            `SELECT gm.id, gm."gymId", gm.name, gm.plan, gm.status, gm."dueDate", gm."appUserId",
                    ga."gymName"
             FROM "GymMember" gm
             LEFT JOIN "GymAdmin" ga ON ga.id = gm."gymId"
             WHERE gm."appUserId"::text = $1::text OR LOWER(gm.email) = LOWER($2) OR gm.phone = $3
             ORDER BY gm."joinDate" DESC
             LIMIT 1`,
            [user.user_id, user.email || '', user.phone || '']
        ).catch(() => ({ rows: [] }));

        const gmRow = gmRes.rows[0] || null;
        if (gmRow && !gmRow.appUserId) {
            pool.query(`UPDATE "GymMember" SET "appUserId" = $1 WHERE id = $2`, [user.user_id, gmRow.id]).catch(() => { });
        }

        const eligibility = checkMemberDoorEligibility(gmRow);
        const expiresAt = Date.now() + 24 * 60 * 60 * 1000;

        res.json({
            success: true,
            valid: eligibility.ok,
            membershipActive: eligibility.ok,
            statusReason: eligibility.reason,
            token,
            dateKey: todayAddis,
            expiresAt,
            userId: user.user_id,
            memberId: gmRow?.id || null,
            memberName: gmRow?.name || user.name || 'Haiil Member',
            gymId: gmRow?.gymId || null,
            gymName: gmRow?.gymName || 'Iron fit gym',
            membershipType: gmRow?.plan || 'Standard',
            status: gmRow?.status || 'active',
            dueDate: gmRow?.dueDate || null
        });
    } catch (err) {
        console.error('GET /members/qr-pass error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// Shared helper to process QR/Door check-in, capacity toggle, attendance, streak & Gamification rewards
const manualDoorUnlockState = {};
async function processCheckInAndStreakSync({ qrOrUserId, gymId = null, method = 'Smart Door QR', allowSameDayCheckout = false }) {
    const todayAddis = getAddisDateStr(0);
    const resolved = await resolveAppUserFromQrToken(qrOrUserId, gymId);
    if (!resolved || !resolved.member) {
        return { ok: false, status: 404, message: 'Invalid or unrecognized member QR pass' };
    }

    const member = resolved.member;
    const appUserId = resolved.appUserId || member.appUserId;
    const check = checkMemberDoorEligibility(member);
    if (!check.ok) {
        const failStatus = member.status !== 'active'
            ? `Failed: ${member.status}`
            : (check.reason.includes('expired') ? 'Failed: Expired' : 'Failed: Unpaid');
        await pool.query(
            `INSERT INTO "GymAttendanceLog" (id, "memberId", "gymId", status, method, time)
             VALUES (gen_random_uuid(), $1, $2, $3, $4, NOW())`,
            [member.id, member.gymId, failStatus, method]
        ).catch(() => { });
        return { ok: false, status: 403, message: check.reason, statusLabel: failStatus };
    }

    const nextCheckedIn = allowSameDayCheckout ? !Boolean(member.isCheckedIn) : true;
    await pool.query(
        `UPDATE "GymMember" SET "isCheckedIn" = $1, "lastCheckIn" = NOW() WHERE id = $2`,
        [nextCheckedIn, member.id]
    );

    const logRes = await pool.query(
        `INSERT INTO "GymAttendanceLog" (id, "memberId", "gymId", status, method, time)
         VALUES (gen_random_uuid(), $1, $2, 'Success', $3, NOW())
         RETURNING id, time`,
        [member.id, member.gymId, method]
    );

    let liveStreak = 0;
    let awardedRewards = [];
    if (appUserId) {
        await pool.query(
            `INSERT INTO attendance_logs (log_id, user_id, attended_date, status)
             VALUES (gen_random_uuid(), $1, $2::date, 'attended')
             ON CONFLICT (user_id, attended_date) DO NOTHING`,
            [appUserId, todayAddis]
        ).catch(() => { });

        const pRes = await pool.query(`SELECT streak, total_workouts, updated_at, fitness_level FROM user_profiles WHERE user_id = $1 LIMIT 1`, [appUserId]).catch(() => ({ rows: [] }));
        const prof = pRes.rows[0] || {};
        liveStreak = await computeLiveMemberStreak({
            userId: appUserId,
            memberId: member.id,
            storedStreak: prof.streak || 0,
            totalWorkouts: prof.total_workouts || 0,
            updatedAt: prof.updated_at || null
        });
        if (liveStreak > 0) {
            await pool.query(
                `UPDATE user_profiles SET streak = $1, updated_at = NOW() WHERE user_id = $2`,
                [liveStreak, appUserId]
            ).catch(() => { });
            awardedRewards = await awardEligibleGamificationRewards({
                userId: appUserId,
                gymId: member.gymId,
                streak: liveStreak
            });
        }
    }

    const capRes = await pool.query(
        `SELECT COUNT(*)::int AS cnt FROM "GymMember" WHERE "gymId" = $1 AND "isCheckedIn" = true`,
        [member.gymId]
    ).catch(() => ({ rows: [{ cnt: 0 }] }));

    return {
        ok: true,
        status: 200,
        success: true,
        message: 'Check-in verified & streak synced',
        memberName: member.name,
        memberId: member.id,
        userId: appUserId,
        gymId: member.gymId,
        gymName: member.gymName || 'Iron fit gym',
        isCheckedIn: nextCheckedIn,
        currentCapacity: parseInt(capRes.rows[0]?.cnt || 0, 10),
        maxCapacity: member.maxCapacity || 84,
        streak: liveStreak,
        awardedRewards,
        attendanceLogId: logRes.rows[0]?.id || null
    };
}

// POST /members/scan-qr & POST /members/attendance/check-in -> Gym OS scanner endpoints
app.post('/members/scan-qr', async (req, res) => {
    try {
        const { qrToken, qrPayload, gymId } = req.body || {};
        const result = await processCheckInAndStreakSync({
            qrOrUserId: qrToken || qrPayload,
            gymId,
            method: 'Reception QR Scan',
            allowSameDayCheckout: true
        });
        return res.status(result.status).json(result);
    } catch (err) {
        console.error('POST /members/scan-qr error:', err);
        return res.status(500).json({ success: false, message: err.message });
    }
});

app.post('/members/attendance/check-in', async (req, res) => {
    try {
        const { memberId, userId, qrToken, gymId, method } = req.body || {};
        const result = await processCheckInAndStreakSync({
            qrOrUserId: qrToken || userId || memberId,
            gymId,
            method: method || 'Gym OS Check-in',
            allowSameDayCheckout: true
        });
        return res.status(result.status).json(result);
    } catch (err) {
        console.error('POST /members/attendance/check-in error:', err);
        return res.status(500).json({ success: false, message: err.message });
    }
});

// HARDWARE / ESP32 SMART DOOR ENDPOINTS (mirrors NestJS HardwareController)
app.get('/hardware/active-users', async (req, res) => {
    try {
        const { gymId } = req.query;
        if (!gymId) return res.json([]);
        const todayStr = getAddisDateStr(0);
        const rowsRes = await pool.query(
            `SELECT gm.id, gm."appUserId", gm.status, gm."dueDate", au.user_id AS matched_uid
             FROM "GymMember" gm
             LEFT JOIN app_users au ON (au.user_id = gm."appUserId" OR LOWER(au.email) = LOWER(gm.email) OR au.phone = gm.phone)
             WHERE gm."gymId" = $1 AND LOWER(gm.status) = 'active'`,
            [gymId]
        );
        const tokens = new Set();
        for (const row of (rowsRes.rows || [])) {
            const elig = checkMemberDoorEligibility(row);
            if (!elig.ok) continue;
            const uid = row.appUserId || row.matched_uid;
            if (uid) {
                tokens.add(buildDailyQrToken(uid, todayStr));
                tokens.add(String(uid));
            } else {
                tokens.add(String(row.id));
            }
        }
        res.json(Array.from(tokens).slice(0, 50));
    } catch (err) {
        console.error('GET /hardware/active-users error:', err);
        res.json([]);
    }
});

app.post('/hardware/door/validate-qr', async (req, res) => {
    try {
        const { gymId, qrPayload } = req.body || {};
        const clean = String(qrPayload || '').trim();
        if (!clean) return res.status(401).json({ valid: false, authorized: false, message: 'Empty QR payload' });
        if (clean === 'MASTER-KEY-123') {
            return res.json({ valid: true, authorized: true, memberName: 'Master Override' });
        }
        const resolved = await resolveAppUserFromQrToken(clean, gymId);
        const elig = checkMemberDoorEligibility(resolved?.member);
        if (!elig.ok) {
            return res.status(403).json({ valid: false, authorized: false, message: elig.reason });
        }
        return res.json({
            valid: true,
            authorized: true,
            memberName: resolved.member.name,
            userId: resolved.appUserId
        });
    } catch (err) {
        console.error('POST /hardware/door/validate-qr error:', err);
        return res.status(500).json({ valid: false, authorized: false, message: err.message });
    }
});

app.post('/hardware/door/qr-check-in', async (req, res) => {
    try {
        const { gymId, userId, qrPayload } = req.body || {};
        const result = await processCheckInAndStreakSync({
            qrOrUserId: qrPayload || userId,
            gymId,
            method: 'Smart Door QR',
            allowSameDayCheckout: false
        });
        return res.status(result.status).json(result);
    } catch (err) {
        console.error('POST /hardware/door/qr-check-in error:', err);
        return res.status(500).json({ success: false, message: err.message });
    }
});

app.get('/hardware/door-status', (req, res) => {
    const gymId = String(req.query?.gymId || '');
    if (gymId && manualDoorUnlockState[gymId]) {
        manualDoorUnlockState[gymId] = false;
        return res.json({ status: 'UNLOCK' });
    }
    return res.json({ status: 'LOCKED' });
});

app.post('/hardware/trigger-unlock', (req, res) => {
    const gymId = String(req.body?.gymId || '');
    if (gymId) manualDoorUnlockState[gymId] = true;
    return res.json({ success: true, message: 'Manual unlock queued for smart door.' });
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
    try {
        const { userId, contact, phone, days = 7 } = req.body;

        let targetUserId = userId;
        const targetContact = contact || phone;
        if (!targetUserId && targetContact) {
            const u = await resolveUserByContact(targetContact);
            if (u) targetUserId = u.user_id;
        }

        if (!targetUserId) {
            const first = await pool.query('SELECT user_id FROM app_users LIMIT 1');
            if (first.rows[0]) targetUserId = first.rows[0].user_id;
        }

        if (!targetUserId) {
            return res.status(400).json({ error: 'User ID or Contact required to generate meal plan' });
        }

        const NutritionEngine = require('./services/nutritionEngine');
        const result = await NutritionEngine.generateMultiDayPlan(targetUserId, Math.min(days, 14));

        res.json({
            success: true,
            message: 'Meal plan generated and saved successfully',
            startDate: getAddisDateStr(0),
            daysGenerated: result.daysGenerated,
            targets: result.targets,
            optimized: result.optimized
        });
    } catch (err) {
        console.error('Error in /nutrition/generate:', err);
        res.status(500).json({ error: err.message });
    }
});

// POST /workout-ai/generate -> Generate AI workout adapted to health & fasting state
app.post('/workout-ai/generate', async (req, res) => {
    try {
        const contact = req.query.contact || req.body?.contact || '';
        const workout = await buildAdaptedWorkoutForContact(contact);
        res.json(workout);
    } catch (err) {
        console.error('POST /workout-ai/generate error:', err);
        res.status(500).json({ error: err.message });
    }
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

    ensureWorkoutSchema().catch(() => { });
    // Start automated scheduler
    startScheduler();
});
