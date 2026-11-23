const { Pool, types } = require('pg');
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

// Preserve PostgreSQL DATE columns as exact 'YYYY-MM-DD' strings without timezone skew
types.setTypeParser(1082, str => str);

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL && process.env.DATABASE_URL.includes('localhost')
        ? false
        : { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000
});

pool.on('connect', (client) => {
    client.on('error', (err) => {
        console.error('❌ PostgreSQL acquired/client error handled (non-fatal):', err.message);
    });
});

pool.on('error', (err, client) => {
    console.error('❌ PostgreSQL pool/idle client error handled (non-fatal):', err.message);
});

module.exports = pool;
