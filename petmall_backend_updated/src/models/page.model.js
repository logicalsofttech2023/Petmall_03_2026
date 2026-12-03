const pool = require('../config/db');

const rows = async (sql, p = []) => (await pool.execute(sql, p))[0];
const one = async (sql, p = []) => (await rows(sql, p))[0];

const COLS = 'id, slug, title, description, is_active AS isActive, updated_at AS updatedAt';

// Terms & Conditions / Privacy Policy


const Page = {
  SLUGS: ['terms-and-conditions', 'privacy-policy'],

  list: () => rows(`SELECT id, slug, title, is_active AS isActive, updated_at AS updatedAt FROM cms_pages ORDER BY id`),
  findBySlug: (slug) => one(`SELECT ${COLS} FROM cms_pages WHERE slug=?`, [slug]),
  findActiveBySlug: (slug) => one(`SELECT ${COLS} FROM cms_pages WHERE slug=? AND is_active=1`, [slug]),

  // Ek hi query: row nahi hai to add, hai to update
  upsert: (slug, { title, description, isActive }, adminId) =>
    rows(
      `INSERT INTO cms_pages (slug, title, description, is_active, updated_by) VALUES (?,?,?,?,?)
       ON DUPLICATE KEY UPDATE title=VALUES(title), description=VALUES(description),
         is_active=VALUES(is_active), updated_by=VALUES(updated_by)`,
      [slug, title, description, isActive ?? 1, adminId]
    ),
};


module.exports = Page;
