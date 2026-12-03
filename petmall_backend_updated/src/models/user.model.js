const pool = require('../config/db');

const { buildUpdate } = require('../utils/sql');

const rows = async (sql, p = []) => (await pool.execute(sql, p))[0];

const one = async (sql, p = []) => (await rows(sql, p))[0];

const User = {
  findById: (id) => one('SELECT * FROM users WHERE id=?', [id]),
  findByEmail: (email) => one('SELECT * FROM users WHERE email=?', [email]),
  findByPhone: (phone) => one('SELECT * FROM users WHERE phone=?', [phone]),
  findIdByReferralCode: async (code) => (await one('SELECT id FROM users WHERE referral_code=?', [code]))?.id ?? null,

  async create(d) {
    const r = await rows(
      `INSERT INTO users
        (first_name,last_name,email,phone,country,postal_code,password_hash,role,status,
         is_email_verified,referral_code,referred_by)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [d.firstName, d.lastName, d.email, d.phone ?? null, d.country, d.postalCode ?? null,
       d.passwordHash ?? null, d.role ?? 'user', d.status ?? 'pending',
       d.isEmailVerified ? 1 : 0, d.referralCode, d.referredBy ?? null]
    );
    return r.insertId;
  },

  deletePending: (id) => rows("DELETE FROM users WHERE id=? AND status='pending'", [id]),
  touchLogin: (id, { phoneVerified = false } = {}) =>
  rows(`UPDATE users SET last_login_at=NOW()${phoneVerified ? ', is_phone_verified=1' : ''} WHERE id=?`, [id]),
  
    async updateProfile(id, d) {
    const { sets, params } = buildUpdate(d, {
      firstName: 'first_name', lastName: 'last_name', email: 'email', phone: 'phone', profileImage: 'profile_image',
    });
    if (sets.length) await rows(`UPDATE users SET ${sets.join(', ')} WHERE id=?`, [...params, id]);
  },
  
  setPassword: (id, hash) => rows('UPDATE users SET password_hash=? WHERE id=?', [hash, id]),
  
  
    requestDeletion: (id) => rows("UPDATE users SET status='deactivated', deletion_requested_at=NOW() WHERE id=?", [id]),
  reactivate: (id) => rows("UPDATE users SET status='active', deletion_requested_at=NULL WHERE id=?", [id]),
  
  setStatus: (id, status) => rows('UPDATE users SET status=? WHERE id=?', [status, id]),

  // ----- admin side -----
  async list({ page, limit, search, country, status }) {
    const where = ["role='user'"];
    const params = [];
    if (country) { where.push('country=?'); params.push(country); }
    if (status) { where.push('status=?'); params.push(status); }
    if (search) {
      where.push('(first_name LIKE ? OR last_name LIKE ? OR email LIKE ? OR phone LIKE ?)');
      params.push(...Array(4).fill(`%${search}%`));
    }
    const w = where.join(' AND ');
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) total FROM users WHERE ${w}`, params);
    const [list] = await pool.query(
      `SELECT * FROM users WHERE ${w} ORDER BY id DESC LIMIT ? OFFSET ?`,
      [...params, limit, (page - 1) * limit]
    );
    return { total, list };
  },

  async stats() {
    const [[totals]] = await pool.query(
      `SELECT COUNT(*) total,
              COALESCE(SUM(status='active'),0)  active,
              COALESCE(SUM(status='pending'),0) pending,
              COALESCE(SUM(status='blocked'),0) blocked,
              COALESCE(SUM(created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)),0) newLast7Days
       FROM users WHERE role='user'`
    );
    const [byCountry] = await pool.query(
      `SELECT country, COUNT(*) count FROM users WHERE role='user' GROUP BY country`
    );
    const n = (v) => Number(v) || 0;
    return {
      totals: {
        total: n(totals.total), active: n(totals.active), pending: n(totals.pending),
        blocked: n(totals.blocked), newLast7Days: n(totals.newLast7Days),
      },
      byCountry,
    };
  },
};


module.exports = User;
