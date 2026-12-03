require('dotenv').config();
const req = (k) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing env: ${k}`);
  return v;
};

module.exports = {
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT || 5000),
  corsOrigins: (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'petmall',
  },
  jwt: {
    accessSecret: req('JWT_ACCESS_SECRET'),
    refreshSecret: req('JWT_REFRESH_SECRET'),
    accessExpires: process.env.JWT_ACCESS_EXPIRES || '15m',
    refreshDays: Number(process.env.REFRESH_TOKEN_DAYS || 30),
  },
  otp: {
    provider: process.env.OTP_PROVIDER || 'console',
    showInResponse: process.env.SHOW_OTP_IN_RESPONSE === 'true', // sirf testing ke liye
    expiryMinutes: Number(process.env.OTP_EXPIRY_MINUTES || 5),
    maxAttempts: Number(process.env.OTP_MAX_ATTEMPTS || 5),
    msg91Key: process.env.MSG91_AUTH_KEY,
    msg91Template: process.env.MSG91_TEMPLATE_ID,
  },
  admin: {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    firstName: process.env.ADMIN_FIRST_NAME || 'Super',
    lastName: process.env.ADMIN_LAST_NAME || 'Admin',
  },
};

