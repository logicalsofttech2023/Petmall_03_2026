const pool = require('../config/db');
const { buildUpdate } = require('../utils/sql');

const rows = async (sql, p = []) => (await pool.execute(sql, p))[0];
const one = async (sql, p = []) => (await rows(sql, p))[0];

const COLS = `id, title, image_url AS imageUrl, link_url AS linkUrl, sort_order AS sortOrder,
              is_active AS isActive, created_at AS createdAt, updated_at AS updatedAt`;
const MAP = { title: 'title', imageUrl: 'image_url', linkUrl: 'link_url', sortOrder: 'sort_order', isActive: 'is_active' };

const Banner = {
  findById: (id) => one(`SELECT ${COLS} FROM banners WHERE id=?`, [id]),

  async create(d) {
    const r = await rows(
      'INSERT INTO banners (title, image_url, link_url, sort_order, is_active) VALUES (?,?,?,?,?)',
      [d.title ?? null, d.imageUrl, d.linkUrl ?? null, d.sortOrder ?? 0, d.isActive ?? 1]
    );
    return r.insertId;
  },

  async update(id, d) {
    const { sets, params } = buildUpdate(d, MAP);
    if (sets.length) await rows(`UPDATE banners SET ${sets.join(', ')} WHERE id=?`, [...params, id]);
  },

  remove: async (id) => (await rows('DELETE FROM banners WHERE id=?', [id])).affectedRows,

  // ----- admin -----
  async list({ page, limit, search, isActive }) {
    const where = [];
    const params = [];
    if (search) { where.push('title LIKE ?'); params.push(`%${search}%`); }
    if (isActive !== undefined) { where.push('is_active=?'); params.push(Number(isActive)); }
    const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const { total } = await one(`SELECT COUNT(*) AS total FROM banners ${w}`, params);
    const [list] = await pool.query(
      `SELECT ${COLS} FROM banners ${w} ORDER BY sort_order ASC, id DESC LIMIT ? OFFSET ?`,
      [...params, limit, (page - 1) * limit]
    );
    return { total, list };
  },

  // ----- website (user) -----
  listActive: () =>
    rows(`SELECT id, title, image_url AS imageUrl, link_url AS linkUrl
          FROM banners WHERE is_active=1 ORDER BY sort_order ASC, id ASC`),
};

module.exports = Banner;
