const pool = require('../config/db');
const { buildUpdate } = require('../utils/sql');

const rows = async (sql, p = []) => (await pool.execute(sql, p))[0];
const one = async (sql, p = []) => (await rows(sql, p))[0];

const COLS = `id, question, answer, sort_order AS sortOrder, is_active AS isActive,
              created_at AS createdAt, updated_at AS updatedAt`;
              
const MAP = { question: 'question', answer: 'answer', sortOrder: 'sort_order', isActive: 'is_active' };

const Faq = {
  findById: (id) => one(`SELECT ${COLS} FROM faqs WHERE id=?`, [id]),

  async create(d) {
    const r = await rows('INSERT INTO faqs (question, answer, sort_order, is_active) VALUES (?,?,?,?)',
      [d.question, d.answer, d.sortOrder ?? 0, d.isActive ?? 1]);
    return r.insertId;
  },

  async update(id, d) {
    const { sets, params } = buildUpdate(d, MAP);
    if (sets.length) await rows(`UPDATE faqs SET ${sets.join(', ')} WHERE id=?`, [...params, id]);
  },

  remove: async (id) => (await rows('DELETE FROM faqs WHERE id=?', [id])).affectedRows,

  // ----- admin -----
  async list({ page, limit, search, isActive }) {
    const where = [];
    const params = [];
    if (search) { where.push('question LIKE ?'); params.push(`%${search}%`); }
    if (isActive !== undefined) { where.push('is_active=?'); params.push(Number(isActive)); }
    const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const { total } = await one(`SELECT COUNT(*) AS total FROM faqs ${w}`, params);
    const [list] = await pool.query(
      `SELECT ${COLS} FROM faqs ${w} ORDER BY sort_order ASC, id DESC LIMIT ? OFFSET ?`,
      [...params, limit, (page - 1) * limit]
    );
    return { total, list };
  },

  // ----- website (user) -----
  listActive: () =>
    rows('SELECT id, question, answer FROM faqs WHERE is_active=1 ORDER BY sort_order ASC, id ASC'),
};

module.exports = Faq;
