const pool = require('../config/db');

const PasswordReset = {
  async recentExists(userId, seconds) {
    const [r] = await pool.execute(
      'SELECT id FROM password_resets WHERE user_id=? AND created_at > DATE_SUB(NOW(), INTERVAL ? SECOND)',
      [userId, seconds]
    );
    return r.length > 0;
  },
  invalidateAll: (userId) => pool.execute('UPDATE password_resets SET used=1 WHERE user_id=? AND used=0', [userId]),
  create: (userId, otpHash, minutes) =>
    pool.execute(
      'INSERT INTO password_resets (user_id, otp_hash, expires_at) VALUES (?,?, DATE_ADD(NOW(), INTERVAL ? MINUTE))',
      [userId, otpHash, minutes]
    ),
  async findLatestActive(userId) {
    const [r] = await pool.execute(
      'SELECT * FROM password_resets WHERE user_id=? AND used=0 ORDER BY id DESC LIMIT 1',
      [userId]
    );
    return r[0];
  },
  addAttempt: (id) => pool.execute('UPDATE password_resets SET attempts = attempts + 1 WHERE id=?', [id]),
  markUsed: (id) => pool.execute('UPDATE password_resets SET used=1 WHERE id=?', [id]),
};

module.exports = PasswordReset;