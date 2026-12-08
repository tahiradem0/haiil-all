const crypto = require('crypto');
const router = require('express').Router();
require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });

// Simple per-IP throttle. Good enough for a single admin instance.
const attempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

function safeEqual(a, b) {
    const left = Buffer.from(String(a));
    const right = Buffer.from(String(b));
    if (left.length !== right.length) return false;
    return crypto.timingSafeEqual(left, right);
}

// POST /api/auth/login
router.post('/login', (req, res) => {
    const ip = req.ip || req.connection?.remoteAddress || 'unknown';
    const now = Date.now();
    const record = attempts.get(ip) || { count: 0, resetAt: now + WINDOW_MS };

    if (now > record.resetAt) {
        record.count = 0;
        record.resetAt = now + WINDOW_MS;
    }

    if (record.count >= MAX_ATTEMPTS) {
        return res.status(429).json({ error: 'Too many login attempts. Try again later.' });
    }

    const { username, email, password } = req.body || {};
    const userInput = username || email;
    const adminUser = process.env.ADMIN_USERNAME;
    const adminEmail = process.env.SUPERADMIN_EMAIL;
    const adminPass = process.env.ADMIN_PASSWORD || process.env.SUPERADMIN_PASSWORD;

    if (!adminPass || (!adminUser && !adminEmail)) {
        return res.status(503).json({ error: 'Admin credentials are not configured on the server.' });
    }

    const userMatches =
        (adminUser && safeEqual(userInput, adminUser)) ||
        (adminEmail && safeEqual(userInput, adminEmail));
    const passMatches = safeEqual(password || '', adminPass);

    if (userMatches && passMatches) {
        attempts.delete(ip);
        req.session.authenticated = true;
        req.session.username = userInput;
        return res.json({ success: true, message: 'Login successful', username: userInput });
    }

    record.count += 1;
    attempts.set(ip, record);
    return res.status(401).json({ error: 'Invalid credentials' });
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) return res.status(500).json({ error: 'Logout failed' });
        res.clearCookie('connect.sid');
        return res.json({ success: true, message: 'Logged out' });
    });
});

// GET /api/auth/check
router.get('/check', (req, res) => {
    if (req.session && req.session.authenticated) {
        return res.json({ authenticated: true, username: req.session.username });
    }
    return res.json({ authenticated: false });
});

module.exports = router;
