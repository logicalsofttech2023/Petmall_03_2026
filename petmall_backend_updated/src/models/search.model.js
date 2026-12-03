const pool = require('../config/db');

const like = (q) => `%${q.replace(/[\\%_]/g, '\\$&')}%`; // user ke % _ ko literal banao

// Header search: active categories + sub categories (name se). Naye tables (stores/products) aane par yahin add karna.

const Search = {
  async run(q, limit = 8) {
    const p = [like(q), limit];
    const [cats] = await pool.query(
      'SELECT id, name, image_url AS imageUrl FROM categories WHERE is_active=1 AND name LIKE ? ORDER BY name LIMIT ?', p);
    const [subs] = await pool.query(
      `SELECT s.id, s.category_id AS categoryId, s.name, s.image_url AS imageUrl, c.name AS categoryName
       FROM sub_categories s JOIN categories c ON c.id=s.category_id
       WHERE s.is_active=1 AND c.is_active=1 AND s.name LIKE ? ORDER BY s.name LIMIT ?`, p);
    return { categories: cats, subCategories: subs };
  },
};

module.exports = Search;
