require('dotenv').config();
const app = require('./app');
const pool = require('./db/pool');

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  try {
    await pool.query('SELECT NOW()');
    app.listen(PORT, () => {
      console.log(`DSA Adventure running at http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to connect to PostgreSQL. Check .env and run npm run db:reset.', err.message);
    process.exit(1);
  }
}

startServer();
