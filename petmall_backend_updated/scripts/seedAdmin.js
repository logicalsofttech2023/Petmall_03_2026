const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const pool = require('../src/config/db');
const { admin } = require('../src/config/env');

(async () => {
  try {
    if (!admin.email || !admin.password) throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD .env me set karo');
    const [ex] = await pool.execute('SELECT id FROM users WHERE email=?', [admin.email.toLowerCase()]);
    if (ex.length) { console.log('Admin already exists:', admin.email); return; }
    const code = Array.from(crypto.randomBytes(8), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
    await pool.execute(
      `INSERT INTO users (first_name,last_name,email,country,password_hash,role,status,is_email_verified,referral_code)
       VALUES (?,?,?,?,?,'superadmin','active',1,?)`,
      [admin.firstName, admin.lastName, admin.email.toLowerCase(), 'IN', await bcrypt.hash(admin.password, 12), code]
    );
    console.log('Superadmin created:', admin.email);
  } catch (e) {
    console.error('Seed failed:', e.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();