const { Pool, types } = require('pg');

// Keep PostgreSQL DATE columns as exact 'YYYY-MM-DD' strings (no timezone shifting)
types.setTypeParser(1082, (val) => val);

if (!process.env.DATABASE_URL) {
  console.error('Missing DATABASE_URL in .env');
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

module.exports = pool;