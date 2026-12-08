const { Pool, types } = require('pg');
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

// Preserve PostgreSQL DATE columns as exact 'YYYY-MM-DD' strings without timezone skew
types.setTypeParser(1082, str => str);

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL && process.env.DATABASE_URL.includes('localhost')
        ? false
        : { rejectUnauthorized: process.env.DATABASE_SSL_INSECURE !== 'true' },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 30000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
});

// Auto-retry transient idle-socket drops once so overnight idle connections don't surface 500s
const rawQuery = pool.query.bind(pool);
pool.query = async (...args) => {
    try {
        return await rawQuery(...args);
    } catch (err) {
        const msg = String(err?.message || '').toLowerCase();
        const isTransient = err?.code === 'ECONNRESET' || err?.code === 'ETIMEDOUT' ||
            msg.includes('connection terminated') || msg.includes('connection reset');
        if (!isTransient) throw err;
        return await rawQuery(...args);
    }
};

pool.on('connect', (client) => {
    client.on('error', (err) => {
        console.error('❌ PostgreSQL acquired/client error handled (non-fatal):', err.message);
    });
});

pool.on('error', (err, client) => {
    console.error('❌ PostgreSQL pool/idle client error handled (non-fatal):', err.message);
});

module.exports = pool;
