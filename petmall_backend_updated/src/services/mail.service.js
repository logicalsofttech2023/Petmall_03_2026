const { isProd } = require('../config/env');
const AppError = require('../utils/AppError');

async function sendMail({ to, subject, text }) {
  if (isProd) throw new AppError('Email provider not configured', 500, 'MAIL_NOT_CONFIGURED');
  console.log(`[DEV MAIL] to=${to} | ${subject}\n${text}`);
}

module.exports = { sendMail };