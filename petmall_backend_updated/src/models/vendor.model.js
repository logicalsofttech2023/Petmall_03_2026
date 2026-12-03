const pool = require('../config/db');
const { buildUpdate } = require('../utils/sql');

const rows = async (sql, p = []) => (await pool.execute(sql, p))[0];
const one = async (sql, p = []) => (await rows(sql, p))[0];

const V = `v.id, v.user_id AS userId, v.business_name AS businessName, v.business_type AS businessType,
  v.description, v.address, v.city, v.lat, v.lng, v.status, v.rejection_reason AS rejectionReason,
  v.submitted_at AS submittedAt, v.reviewed_at AS reviewedAt, v.created_at AS createdAt`;
const DOC = `d.id, d.vendor_id AS vendorId, d.type_id AS typeId, t.code, t.name, t.is_required AS isRequired,
  d.original_name AS originalName, d.mime, d.status, d.reject_reason AS rejectReason, d.updated_at AS updatedAt`;
const MAP = {
  businessName: 'business_name', businessType: 'business_type', description: 'description',
  address: 'address', city: 'city', lat: 'lat', lng: 'lng',
};
const fmt = (v) => v && { ...v, lat: Number(v.lat), lng: Number(v.lng) };
const fmtDoc = (d) => d && { ...d, isRequired: !!d.isRequired };

const Vendor = {
  findByUser: async (userId) => fmt(await one(`SELECT ${V} FROM vendors v WHERE v.user_id=?`, [userId])),
  findById: async (id) => fmt(await one(`SELECT ${V} FROM vendors v WHERE v.id=?`, [id])),

  async create(userId, d) {
    const r = await rows(
      `INSERT INTO vendors (user_id,business_name,business_type,description,address,city,lat,lng)
       VALUES (?,?,?,?,?,?,?,?)`,
      [userId, d.businessName, d.businessType ?? 'individual', d.description ?? null, d.address, d.city, d.lat, d.lng]
    );
    return r.insertId;
  },

  async update(id, d) {
    const { sets, params } = buildUpdate(d, MAP);
    if (sets.length) await rows(`UPDATE vendors SET ${sets.join(', ')} WHERE id=?`, [...params, id]);
  },

  submit: (id) => rows("UPDATE vendors SET status='pending', rejection_reason=NULL, submitted_at=NOW() WHERE id=?", [id]),
  setStatus: (id, status, reason, adminId) =>
    rows('UPDATE vendors SET status=?, rejection_reason=?, reviewed_at=NOW(), reviewed_by=? WHERE id=?',
      [status, reason ?? null, adminId, id]),

  // Country ki list; us country ke liye kuch na ho to '*' wali
  async typesFor(country) {
    const q = 'SELECT id, code, name, is_required AS isRequired FROM kyc_document_types WHERE country=? AND is_active=1 ORDER BY is_required DESC, id';
    let list = await rows(q, [country]);
    if (!list.length) list = await rows(q, ['*']);
    return list.map((t) => ({ ...t, isRequired: !!t.isRequired }));
  },

  documents: async (vendorId) =>
    (await rows(`SELECT ${DOC} FROM vendor_documents d JOIN kyc_document_types t ON t.id=d.type_id WHERE d.vendor_id=? ORDER BY d.id`, [vendorId])).map(fmtDoc),
  findDoc: (id, vendorId) => one('SELECT * FROM vendor_documents WHERE id=? AND vendor_id=?', [id, vendorId]),

  // Same type dobara upload ho to replace (status wapas pending). Purani file ka naam return karta hai
  async upsertDoc({ vendorId, typeId, fileName, originalName, mime }) {
    const old = await one('SELECT file_name FROM vendor_documents WHERE vendor_id=? AND type_id=?', [vendorId, typeId]);
    await rows(
      `INSERT INTO vendor_documents (vendor_id,type_id,file_name,original_name,mime) VALUES (?,?,?,?,?)
       ON DUPLICATE KEY UPDATE file_name=VALUES(file_name), original_name=VALUES(original_name),
         mime=VALUES(mime), status='pending', reject_reason=NULL`,
      [vendorId, typeId, fileName, originalName ?? null, mime]
    );
    return old?.file_name ?? null;
  },
  removeDoc: (id) => rows('DELETE FROM vendor_documents WHERE id=?', [id]),
  setDocStatus: (id, status, reason) =>
    rows('UPDATE vendor_documents SET status=?, reject_reason=? WHERE id=?', [status, reason ?? null, id]),

  // ----- admin -----
  async list({ page, limit, status, search }) {
    const where = [];
    const params = [];
    if (status) { where.push('v.status=?'); params.push(status); }
    if (search) {
      where.push('(v.business_name LIKE ? OR u.email LIKE ? OR u.first_name LIKE ? OR u.last_name LIKE ? OR u.phone LIKE ?)');
      params.push(...Array(5).fill(`%${search}%`));
    }
    const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const from = `FROM vendors v JOIN users u ON u.id=v.user_id ${w}`;
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) total ${from}`, params);
    const [list] = await pool.query(
      `SELECT ${V}, CONCAT(u.first_name,' ',u.last_name) AS ownerName, u.email, u.phone, u.country
       ${from} ORDER BY v.id DESC LIMIT ? OFFSET ?`,
      [...params, limit, (page - 1) * limit]
    );
    return { total, list: list.map(fmt) };
  },
};

module.exports = Vendor;