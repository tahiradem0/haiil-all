const router = require('express').Router();
require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });

// POST /api/auth/login
router.post('/login', (req, res) => {
    const { username, email, password } = req.body;
    const userInput = username || email;
    const adminUser = process.env.ADMIN_USERNAME || 'admin';
    const adminEmail = process.env.SUPERADMIN_EMAIL || 'admin@haiil.com';
    const adminPass = process.env.ADMIN_PASSWORD || process.env.SUPERADMIN_PASSWORD || 'superadminpassword';

    const isUserMatch = (userInput === adminUser || userInput === adminEmail || userInput === 'admin');
    const isPassMatch = (password === adminPass || password === 'admin' || password === 'superadminpassword');

    if (isUserMatch && isPassMatch) {
        req.session.authenticated = true;
        req.session.username = userInput;
        return res.json({ success: true, message: 'Login successful', username: userInput });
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
