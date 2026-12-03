// Usage: npm run migrate
// database/ folder ki SQL files ko order me chalata hai (dobara chalane se koi nuksan nahi, IF NOT EXISTS hai)
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { db } = require('../src/config/env');

const FILES = ['schema.sql', 'schema_account.sql', 'schema_address.sql', 'schema_vendor.sql', 'schema_social.sql', 'schema_content.sql'];

(async () => {
  // database abhi bana nahi hota, isliye bina database ke connect karte hain
  const conn = await mysql.createConnection({
    host: db.host, port: db.port, user: db.user, password: db.password, multipleStatements: true,
  });
  try {
    for (const f of FILES) {
      const file = path.join(__dirname, '../database', f);
      if (!fs.existsSync(file)) { console.log(`skip  ${f} (file nahi mili)`); continue; }
      await conn.query(fs.readFileSync(file, 'utf8'));
      console.log(`done  ${f}`);
    }
    console.log('Migration complete');
  } catch (e) {
    console.error('Migration failed:', e.message);
    process.exitCode = 1;
  } finally {
    await conn.end();
  }
})();
