const router = require('express').Router();
require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });

// POST /api/auth/login
router.post('/login', (req, res) => {
    const { username, password } = req.body;
    const adminUser = process.env.ADMIN_USERNAME;
    const adminPass = process.env.ADMIN_PASSWORD;

    if (username === adminUser && password === adminPass) {
        req.session.authenticated = true;
        req.session.username = username;
        return res.json({ success: true, message: 'Login successful', username });
    }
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
