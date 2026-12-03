// User side authentication (register / login / refresh / logout / me)
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/user.model');
const RefreshToken = require('../models/refreshToken.model');
const otpService = require('./otp.service');

const mail = require('./mail.service');
const PasswordReset = require('../models/passwordReset.model');

const { issueTokens, sha256 } = require('./token.service');
const { jwt: jwtCfg, otp: otpCfg } = require('../config/env');
const AppError = require('../utils/AppError');
const { isOtpCountry } = require('../utils/countries');
const { normalizePhone, normalizeOtpPhone } = require('../utils/phone');

const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const genReferral = () => Array.from(crypto.randomBytes(8), (b) => ALPHABET[b % ALPHABET.length]).join('');

const toPublic = (u) => ({
  id: u.id,
  firstName: u.first_name,
  lastName: u.last_name,
  email: u.email,
  phone: u.phone,
  country: u.country,
  postalCode: u.postal_code,
  profileImage: u.profile_image ?? null,
  role: u.role,
  status: u.status,
  referralCode: u.referral_code,
  createdAt: u.created_at,
});

async function resolveReferrer(code) {
  if (!code) return null;
  const id = await User.findIdByReferralCode(code);
  if (!id) throw new AppError('Invalid referral code', 422, 'INVALID_REFERRAL');
  return id;
}

async function register(d) {
  const otpCountry = isOtpCountry(d.country);
  const phone = d.phone ? normalizePhone(d.phone, d.country) : null;
  const referredBy = await resolveReferrer(d.referralCode);
  const byEmail = await User.findByEmail(d.email);
  const byPhone = phone ? await User.findByPhone(phone) : null;

  // Purane adhoore (pending) records hata do, ab register me OTP nahi hota
  for (const u of [byEmail, byPhone]) if (u?.status === 'pending') await User.deletePending(u.id);
  const taken = (u) => u && u.status !== 'pending';
  if (taken(byEmail) || taken(byPhone)) {
    throw new AppError('Email or phone already registered', 409, 'DUPLICATE');
  }

  // India: password nahi (login mobile OTP se). Baaki countries: email + password
  await User.create({
    firstName: d.firstName, lastName: d.lastName, email: d.email, phone,
    country: d.country, postalCode: d.postalCode, referredBy,
    passwordHash: otpCountry ? null : await bcrypt.hash(d.password, 12),
    referralCode: genReferral(),
    status: 'active',
  });
  return { loginMethod: otpCountry ? 'otp' : 'password' };
}

async function reactivateIfNeeded(user) {
  if (user.status === 'deactivated' && user.role === 'user') {
    await User.reactivate(user.id);
    user.status = 'active';
    return true;
  }
  if (user.status !== 'active') throw new AppError('Account not active', 403, 'ACCOUNT_INACTIVE');
  return false;
}

async function requestLoginOtp({ phone }) {
  const p = normalizeOtpPhone(phone);
  const user = await User.findByPhone(p);
  // Response same rehta hai, taaki koi number check na kar sake
  if (user && ['active', 'deactivated'].includes(user.status) && user.role === 'user') return { devOtp: await otpService.sendOtp(p, 'login') };
  return {};
}

async function verifyLoginOtp({ phone, otp }, meta) {
  const p = normalizeOtpPhone(phone);
  await otpService.verifyOtp(p, 'login', otp);
  const user = await User.findByPhone(p);
   if (!user) throw new AppError('Account not active', 403, 'ACCOUNT_INACTIVE');
  const reactivated = await reactivateIfNeeded(user);
  await User.touchLogin(user.id, { phoneVerified: true });
  return { user: toPublic(user), reactivated, ...(await issueTokens(user, meta)) };
}

// scope: 'user' (customer login) | 'admin' (admin panel login)

async function loginWithPassword({ email, password }, scope, meta) {
  const bad = () => new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  const user = await User.findByEmail(email);
  const ok = await bcrypt.compare(password, user?.password_hash || DUMMY_HASH);
  if (!user || !user.password_hash || !ok) throw bad();

  const isAdmin = user.role === 'admin' || user.role === 'superadmin';
  if (scope === 'admin' && !isAdmin) throw bad();
  if (scope === 'user') {
    if (isAdmin) throw bad();
    if (isOtpCountry(user.country)) throw new AppError('Please login with mobile OTP', 400, 'USE_OTP_LOGIN');
  }
  if (user.status === 'blocked') throw new AppError('Your account has been blocked', 403, 'ACCOUNT_BLOCKED');
   const reactivated = await reactivateIfNeeded(user);

  await User.touchLogin(user.id);
  return { user: toPublic(user), reactivated, ...(await issueTokens(user, meta)) };
}

async function refresh({ refreshToken }, meta) {
  let payload;
  try {
    payload = jwt.verify(refreshToken, jwtCfg.refreshSecret);
  } catch {
    throw new AppError('Invalid refresh token', 401, 'TOKEN_INVALID');
  }
  const stored = await RefreshToken.findValid(sha256(refreshToken));
  if (!stored) {
    await RefreshToken.revokeAllForUser(payload.sub); // purana token dobara use hua => sab logout
    throw new AppError('Invalid refresh token', 401, 'TOKEN_INVALID');
  }
  await RefreshToken.revokeById(stored.id); // rotation
  const user = await User.findById(payload.sub);
  if (!user || user.status !== 'active') throw new AppError('Account not active', 403, 'ACCOUNT_INACTIVE');
  return issueTokens(user, meta);
}


const canReset = (u) => u && u.status === 'active' && u.role === 'user' && u.password_hash;

async function forgotPassword({ email }) {
  const user = await User.findByEmail(email);
  if (!canReset(user)) return {};
  if (await PasswordReset.recentExists(user.id, 30)) return {};
  await PasswordReset.invalidateAll(user.id);
  const otp = String(crypto.randomInt(100000, 1000000));
  await PasswordReset.create(user.id, await bcrypt.hash(otp, 8), otpCfg.expiryMinutes);
  await mail.sendMail({
    to: user.email,
    subject: 'Petmall password reset code',
    text: `Your Petmall password reset code is ${otp}. It expires in ${otpCfg.expiryMinutes} minutes. If you did not request this, ignore this email.`,
  });
  return { devOtp: otpCfg.showInResponse ? otp : undefined };
}

async function resetPassword({ email, otp, newPassword }) {
  const invalid = () => new AppError('Invalid or expired code', 400, 'OTP_INVALID');
  const user = await User.findByEmail(email);
  if (!canReset(user)) throw invalid();
  const rec = await PasswordReset.findLatestActive(user.id);
  if (!rec || new Date(rec.expires_at) < new Date()) throw invalid();
  if (rec.attempts >= otpCfg.maxAttempts) throw new AppError('Too many attempts, request a new code', 429, 'OTP_LOCKED');
  if (!(await bcrypt.compare(otp, rec.otp_hash))) {
    await PasswordReset.addAttempt(rec.id);
    throw invalid();
  }
  if (await bcrypt.compare(newPassword, user.password_hash)) {
    throw new AppError('New password must be different from the old one', 422, 'SAME_PASSWORD');
  }
  await User.setPassword(user.id, await bcrypt.hash(newPassword, 12));
  await PasswordReset.markUsed(rec.id);
  await RefreshToken.revokeAllForUser(user.id);
  return {};
}


const logout = ({ refreshToken }) => RefreshToken.revokeByHash(sha256(refreshToken));

async function me(id) {
  const user = await User.findById(id);
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');
  return toPublic(user);
}

module.exports = {
  toPublic, register, requestLoginOtp, verifyLoginOtp,
  loginWithPassword, refresh, logout, me, forgotPassword, resetPassword,
};