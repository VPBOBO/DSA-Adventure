const { Pool } = require('pg');
require('dotenv').config();

const poolConfig = process.env.DB_HOST
  ? {
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 5432,
      database: process.env.DB_NAME || 'dsa_adventure',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
    }
  : process.env.DATABASE_URL
  ? { connectionString: process.env.DATABASE_URL }
  : {
      host: 'localhost',
      port: 5432,
      database: 'dsa_adventure',
      user: 'postgres',
      password: 'postgres',
    };

const pool = new Pool(poolConfig);

module.exports = pool;
