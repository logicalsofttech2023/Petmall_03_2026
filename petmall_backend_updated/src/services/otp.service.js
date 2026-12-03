const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const Otp = require('../models/otp.model');
const { otp: cfg, isProd } = require('../config/env');
const AppError = require('../utils/AppError');

const genOtp = () => String(crypto.randomInt(100000, 1000000));

async function deliver(phone, otp) {
  if (cfg.provider === 'msg91') {
    // MSG91 OTP API. India ke liye DLT approved template zaroori hai.
    const res = await fetch(
      'https://control.msg91.com/api/v5/otp?' +
        new URLSearchParams({ template_id: cfg.msg91Template, mobile: phone.replace('+', ''), authkey: cfg.msg91Key, otp }),
      { method: 'POST' }
    );
    if (!res.ok) throw new AppError('Could not send OTP, try again', 502, 'OTP_SEND_FAILED');
    return;
  }
  if (isProd) throw new AppError('OTP provider not configured', 500, 'OTP_NOT_CONFIGURED');
  console.log(`[DEV OTP] ${phone} -> ${otp}`);
}

async function sendOtp(phone, purpose) {
  if (await Otp.recentExists(phone, purpose, 30)) {
    throw new AppError('Please wait 30 seconds before requesting another OTP', 429, 'OTP_THROTTLED');
  }
  await Otp.invalidateAll(phone, purpose);
  const otp = genOtp();
  await Otp.create(phone, purpose, await bcrypt.hash(otp, 8), cfg.expiryMinutes);
  await deliver(phone, otp);
  // Sirf dev me (console provider + production nahi) OTP response me bhejte hain
  return cfg.showInResponse ? otp : undefined;
}

async function verifyOtp(phone, purpose, code) {
  const rec = await Otp.findLatestActive(phone, purpose);
  if (!rec) throw new AppError('OTP not found, request a new one', 400, 'OTP_INVALID');
  if (new Date(rec.expires_at) < new Date()) throw new AppError('OTP expired', 400, 'OTP_EXPIRED');
  if (rec.attempts >= cfg.maxAttempts) throw new AppError('Too many attempts, request a new OTP', 429, 'OTP_LOCKED');
  if (!(await bcrypt.compare(code, rec.otp_hash))) {
    await Otp.addAttempt(rec.id);
    throw new AppError('Incorrect OTP', 400, 'OTP_INVALID');
  }
  await Otp.markUsed(rec.id);
}

module.exports = { sendOtp, verifyOtp };
