const app = require('./app');
const pool = require('./config/db');
const { port } = require('./config/env');

(async () => {
  try {
    await pool.query('SELECT 1');
    console.log('MySQL connected');
  } catch (e) {
    console.error('MySQL connection failed:', e.message);
    process.exit(1);
  }
  const { otp } = require('./config/env');
  console.log(`OTP provider: ${otp.provider} | OTP in response: ${otp.showInResponse}`);
  const server = app.listen(port, () => console.log(`Petmall API running on :${port}`));
  const shutdown = () => server.close(() => pool.end().then(() => process.exit(0)));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
})();
