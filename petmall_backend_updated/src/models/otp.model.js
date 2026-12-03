const pool = require('../config/db');

const Otp = {
  async recentExists(phone, purpose, seconds) {
    const [r] = await pool.execute(
      `SELECT id FROM otps WHERE phone=? AND purpose=? AND created_at > DATE_SUB(NOW(), INTERVAL ? SECOND)`,
      [phone, purpose, seconds]
    );
    return r.length > 0;
  },
  invalidateAll: (phone, purpose) =>
    pool.execute('UPDATE otps SET used=1 WHERE phone=? AND purpose=? AND used=0', [phone, purpose]),
  create: (phone, purpose, otpHash, minutes) =>
    pool.execute(
      `INSERT INTO otps (phone, purpose, otp_hash, expires_at) VALUES (?,?,?, DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
      [phone, purpose, otpHash, minutes]
    ),
  async findLatestActive(phone, purpose) {
    const [r] = await pool.execute(
      'SELECT * FROM otps WHERE phone=? AND purpose=? AND used=0 ORDER BY id DESC LIMIT 1',
      [phone, purpose]
    );
    return r[0];
  },
  addAttempt: (id) => pool.execute('UPDATE otps SET attempts = attempts + 1 WHERE id=?', [id]),
  markUsed: (id) => pool.execute('UPDATE otps SET used=1 WHERE id=?', [id]),
};

module.exports = Otp;
