const pool = require('../config/db');

const { buildUpdate } = require('../utils/sql');

const rows = async (sql, p = []) => (await pool.execute(sql, p))[0];
const one = async (sql, p = []) => (await rows(sql, p))[0];

const COLS = `id, name, image_url AS imageUrl, is_active AS isActive,
              created_at AS createdAt, updated_at AS updatedAt`;
const MAP = { name: 'name', imageUrl: 'image_url', isActive: 'is_active' };

const Category = {
  findById: (id) => one(`SELECT ${COLS} FROM categories WHERE id=?`, [id]),
  exists: async (id) => !!(await one('SELECT id FROM categories WHERE id=?', [id])),

  async create(d) {
    const r = await rows('INSERT INTO categories (name, image_url, is_active) VALUES (?,?,?)',
      [d.name, d.imageUrl, d.isActive ?? 1]);
    return r.insertId;
  },

  async update(id, d) {
    const { sets, params } = buildUpdate(d, MAP);
    if (sets.length) await rows(`UPDATE categories SET ${sets.join(', ')} WHERE id=?`, [...params, id]);
  },

  // sub categories FK CASCADE se apne aap delete ho jati hain
  remove: async (id) => (await rows('DELETE FROM categories WHERE id=?', [id])).affectedRows,

  // ----- admin -----
  async list({ page, limit, search, isActive }) {
    const where = [];
    const params = [];
    if (search) { where.push('name LIKE ?'); params.push(`%${search}%`); }
    if (isActive !== undefined) { where.push('is_active=?'); params.push(Number(isActive)); }
    const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const { total } = await one(`SELECT COUNT(*) AS total FROM categories ${w}`, params);
    const [list] = await pool.query(
      `SELECT ${COLS} FROM categories ${w} ORDER BY id DESC LIMIT ? OFFSET ?`,
      [...params, limit, (page - 1) * limit]
    );
    return { total, list };
  },

  // ----- website (user) -----
  listActive: () =>
    rows('SELECT id, name, image_url AS imageUrl FROM categories WHERE is_active=1 ORDER BY id ASC'),
};

module.exports = Category;
