const fs = require('fs');
const path = require('path');
const pool = require('../src/config/db');

const DAYS = Number(process.env.ACCOUNT_DELETE_DAYS || 30);

(async () => {
  try {
    const [users] = await pool.execute(
      `SELECT id, profile_image FROM users
       WHERE role='user' AND deletion_requested_at IS NOT NULL
         AND deletion_requested_at < DATE_SUB(NOW(), INTERVAL ? DAY)`,
      [DAYS]
    );
    let done = 0;
    for (const u of users) {
      try {
               const [docs] = await pool.execute(
          'SELECT d.file_name FROM vendor_documents d JOIN vendors v ON v.id=d.vendor_id WHERE v.user_id=?', [u.id]
        );
        await pool.execute('DELETE FROM users WHERE id=?', [u.id]);
        for (const d of docs) fs.unlink(path.join(__dirname, '../private_uploads/kyc', path.basename(d.file_name)), () => {});
        if (u.profile_image && u.profile_image.startsWith('/uploads/')) {
          fs.unlink(path.join(__dirname, '../uploads', path.basename(u.profile_image)), () => {});
        }
        done++;
      } catch (e) {
        console.error(`User ${u.id} delete failed:`, e.message);
      }
    }
    console.log(`Purged ${done}/${users.length} accounts`);
  } finally {
    await pool.end();
  }
})();