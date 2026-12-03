const pool = require('../config/db');

const RefreshToken = {
  create: ({ userId, tokenHash, days, ua, ip }) =>
    pool.execute(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, user_agent, ip)
       VALUES (?,?, DATE_ADD(NOW(), INTERVAL ? DAY), ?, ?)`,
      [userId, tokenHash, days, ua ? ua.slice(0, 255) : null, ip ?? null]
    ),
  async findValid(tokenHash) {
    const [r] = await pool.execute(
      'SELECT id FROM refresh_tokens WHERE token_hash=? AND revoked=0 AND expires_at > NOW()',
      [tokenHash]
    );
    return r[0];
  },
  revokeById: (id) => pool.execute('UPDATE refresh_tokens SET revoked=1 WHERE id=?', [id]),
  revokeByHash: (hash) => pool.execute('UPDATE refresh_tokens SET revoked=1 WHERE token_hash=?', [hash]),
  revokeAllForUser: (userId) => pool.execute('UPDATE refresh_tokens SET revoked=1 WHERE user_id=?', [userId]),
};

module.exports = RefreshToken;
