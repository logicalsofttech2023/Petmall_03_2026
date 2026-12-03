const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { jwt: cfg } = require('../config/env');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');


const authenticate = asyncHandler(async (req, _res, next) => {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  let payload;
  try {
    payload = jwt.verify(token, cfg.accessSecret);
  } catch {
    throw new AppError('Invalid or expired token', 401, 'TOKEN_INVALID');
  }
  const [rows] = await pool.execute('SELECT id, role, status FROM users WHERE id = ?', [payload.sub]);
  const u = rows[0];
  if (!u || u.status !== 'active') throw new AppError('Account not active', 403, 'ACCOUNT_INACTIVE');
  req.user = { id: u.id, role: u.role };
  next();
});


const authorize = (...roles) => (req, _res, next) =>
  req.user && roles.includes(req.user.role) ? next() : next(new AppError('Forbidden', 403, 'FORBIDDEN'));

module.exports = { authenticate, authorize };
