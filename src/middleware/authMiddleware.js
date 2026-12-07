const pool = require('../db/pool');
const User = require('../models/User');
const AuthService = require('../services/AuthService');

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const decoded = AuthService.verifyToken(token);

    if (!decoded) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }

    const { rows } = await pool.query('SELECT * FROM users WHERE user_id = $1', [decoded.userId]);
    if (rows.length === 0) {
      return res.status(401).json({ error: 'User account no longer exists.' });
    }

    const user = User.fromRow(rows[0]);
    if (!user.isAccountActive()) {
      return res.status(403).json({ error: 'Your account is inactive.' });
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

function requireRole(...roles) {
  const allowed = roles.flat();
  return (req, res, next) => {
    if (!req.user || !allowed.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to access this resource.' });
    }
    next();
  };
}

module.exports = { requireAuth, requireRole };
