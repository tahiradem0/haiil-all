const { Pool, types } = require('pg');
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

// Preserve PostgreSQL DATE columns as exact 'YYYY-MM-DD' strings without timezone skew
types.setTypeParser(1082, str => str);

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL && process.env.DATABASE_URL.includes('localhost')
        ? false
        : { rejectUnauthorized: false }
});

pool.on('connect', () => {
    console.log('✅ Connected to PostgreSQL');
});

pool.on('error', (err) => {
    console.error('❌ PostgreSQL connection error:', err.message);
});

module.exports = pool;
