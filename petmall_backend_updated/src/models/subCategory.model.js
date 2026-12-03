const pool = require('../config/db');
const { buildUpdate } = require('../utils/sql');

const rows = async (sql, p = []) => (await pool.execute(sql, p))[0];
const one = async (sql, p = []) => (await rows(sql, p))[0];

const COLS = `id, category_id AS categoryId, name, image_url AS imageUrl, is_active AS isActive,
              created_at AS createdAt, updated_at AS updatedAt`;
              
const MAP = { categoryId: 'category_id', name: 'name', imageUrl: 'image_url', isActive: 'is_active' };

const SubCategory = {
  findById: (id) => one(`SELECT ${COLS} FROM sub_categories WHERE id=?`, [id]),

  async create(d) {
    const r = await rows('INSERT INTO sub_categories (category_id, name, image_url, is_active) VALUES (?,?,?,?)',
      [d.categoryId, d.name, d.imageUrl, d.isActive ?? 1]);
    return r.insertId;
  },

  async update(id, d) {
    const { sets, params } = buildUpdate(d, MAP);
    if (sets.length) await rows(`UPDATE sub_categories SET ${sets.join(', ')} WHERE id=?`, [...params, id]);
  },

  remove: async (id) => (await rows('DELETE FROM sub_categories WHERE id=?', [id])).affectedRows,

  // ----- admin -----
  async list({ page, limit, search, isActive, categoryId }) {
    const where = [];
    const params = [];
    if (search) { where.push('name LIKE ?'); params.push(`%${search}%`); }
    if (isActive !== undefined) { where.push('is_active=?'); params.push(Number(isActive)); }
    if (categoryId) { where.push('category_id=?'); params.push(categoryId); }
    const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const { total } = await one(`SELECT COUNT(*) AS total FROM sub_categories ${w}`, params);
    const [list] = await pool.query(
      `SELECT ${COLS} FROM sub_categories ${w} ORDER BY id DESC LIMIT ? OFFSET ?`,
      [...params, limit, (page - 1) * limit]
    );
    return { total, list };
  },

  // ----- website (user) -----
  listActive: (categoryId) =>
    rows(
      `SELECT id, category_id AS categoryId, name, image_url AS imageUrl FROM sub_categories
       WHERE is_active=1 ${categoryId ? 'AND category_id=?' : ''} ORDER BY id ASC`,
      categoryId ? [categoryId] : []
    ),
};

module.exports = SubCategory;
