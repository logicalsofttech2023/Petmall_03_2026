const pool = require('../config/db');
const { buildUpdate } = require('../utils/sql');

const rows = async (sql, p = []) => (await pool.execute(sql, p))[0];
const one = async (sql, p = []) => (await rows(sql, p))[0];

const COLS = `id, address, lat, lng, landmark, city, state, pincode,
  address_type AS addressType, is_default AS isDefault, created_at AS createdAt, updated_at AS updatedAt`;
const MAP = {
  address: 'address', lat: 'lat', lng: 'lng', landmark: 'landmark', city: 'city',
  state: 'state', pincode: 'pincode', addressType: 'address_type',
};
// DECIMAL string aata hai -> number
const fmt = (a) => a && { ...a, lat: Number(a.lat), lng: Number(a.lng), isDefault: !!a.isDefault };

const Address = {
  listByUser: async (userId) =>
    (await rows(`SELECT ${COLS} FROM user_addresses WHERE user_id=? ORDER BY is_default DESC, id DESC`, [userId])).map(fmt),
  findOwned: async (id, userId) => fmt(await one(`SELECT ${COLS} FROM user_addresses WHERE id=? AND user_id=?`, [id, userId])),
  count: async (userId) => (await one('SELECT COUNT(*) c FROM user_addresses WHERE user_id=?', [userId])).c,

  // Same user ka same address + same jagah (lat/lng ~1m) pehle se ho to wahi milega (duplicate nahi banega)
  findDuplicate: async (userId, address, lat, lng) =>
    fmt(await one(
      `SELECT ${COLS} FROM user_addresses
       WHERE user_id=? AND address=? AND ABS(lat-?)<0.00001 AND ABS(lng-?)<0.00001 LIMIT 1`,
      [userId, address, lat, lng]
    )),

  async create(userId, d) {
    const r = await rows(
      `INSERT INTO user_addresses (user_id,address,lat,lng,landmark,city,state,pincode,address_type,is_default)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [userId, d.address, d.lat, d.lng, d.landmark ?? null, d.city ?? null, d.state ?? null,
       d.pincode ?? null, d.addressType ?? 'home', d.isDefault ? 1 : 0]
    );
    return r.insertId;
  },

  async update(id, d) {
    const { sets, params } = buildUpdate(d, MAP);
    if (sets.length) await rows(`UPDATE user_addresses SET ${sets.join(', ')} WHERE id=?`, [...params, id]);
  },

  remove: async (id) => (await rows('DELETE FROM user_addresses WHERE id=?', [id])).affectedRows,

  // Sirf ek default: pehle sab 0, phir ye 1 (transaction me)
  async setDefault(userId, id) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute('UPDATE user_addresses SET is_default=0 WHERE user_id=?', [userId]);
      await conn.execute('UPDATE user_addresses SET is_default=1 WHERE id=? AND user_id=?', [id, userId]);
      await conn.commit();
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  },

  latestId: async (userId) => (await one('SELECT id FROM user_addresses WHERE user_id=? ORDER BY id DESC LIMIT 1', [userId]))?.id ?? null,
};

module.exports = Address;
