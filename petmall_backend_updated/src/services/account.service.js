const bcrypt = require('bcryptjs');
const User = require('../models/user.model');
const RefreshToken = require('../models/refreshToken.model');
const otpService = require('./otp.service');
const AppError = require('../utils/AppError');
const { isOtpCountry } = require('../utils/countries');

const DELETE_DAYS = Number(process.env.ACCOUNT_DELETE_DAYS || 30);

async function getUserAndConfirm(userId, { password, otp }) {
  const user = await User.findById(userId);
  if (!user || user.role !== 'user') throw new AppError('Not allowed', 403, 'FORBIDDEN');
  if (isOtpCountry(user.country)) {
    if (!otp || !user.phone) throw new AppError('OTP is required', 400, 'OTP_REQUIRED');
    await otpService.verifyOtp(user.phone, 'login', otp);
  } else if (!password || !(await bcrypt.compare(password, user.password_hash))) {
    throw new AppError('Incorrect password', 400, 'INVALID_PASSWORD');
  }
  return user;
}

async function deactivate(userId, body) {
  await getUserAndConfirm(userId, body);
  await User.setStatus(userId, 'deactivated');
  await RefreshToken.revokeAllForUser(userId);
}

async function requestDeletion(userId, body) {
  await getUserAndConfirm(userId, body);
  await User.requestDeletion(userId);
  await RefreshToken.revokeAllForUser(userId);
  return { deleteAfterDays: DELETE_DAYS };
}

module.exports = { deactivate, requestDeletion, DELETE_DAYS };