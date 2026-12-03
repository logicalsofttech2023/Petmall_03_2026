const pool = require('../config/db');


const rows = async (sql, p = []) => (await pool.execute(sql, p))[0];


const Contact = {
  async create({ userId, subject, message }) {
    const r = await rows('INSERT INTO contact_messages (user_id, subject, message) VALUES (?,?,?)', [userId, subject, message]);
    return r.insertId;
  },


  // ----- admin -----
  async list({ page, limit, status, search }) {
    const where = [];
    const params = [];
    if (status) { where.push('c.status=?'); params.push(status); }
    if (search) {
      where.push('(c.subject LIKE ? OR u.email LIKE ? OR u.first_name LIKE ? OR u.last_name LIKE ?)');
      params.push(...Array(4).fill(`%${search}%`));
    }
    const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const from = `FROM contact_messages c JOIN users u ON u.id=c.user_id ${w}`;
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) total ${from}`, params);
    const [list] = await pool.query(
      `SELECT c.id, c.subject, c.message, c.status, c.created_at AS createdAt,
              u.id AS userId, CONCAT(u.first_name,' ',u.last_name) AS userName, u.email, u.phone
       ${from} ORDER BY c.id DESC LIMIT ? OFFSET ?`,
      [...params, limit, (page - 1) * limit]
    );
    return { total, list };
  },

  
  setStatus: async (id, status) => (await rows('UPDATE contact_messages SET status=? WHERE id=?', [status, id])).affectedRows,
};

module.exports = Contact;