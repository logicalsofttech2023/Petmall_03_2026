// Logged-in user: profile update (image ke saath), change password, contact us
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const User = require('../models/user.model');
const Contact = require('../models/contact.model');
const RefreshToken = require('../models/refreshToken.model');
const { issueTokens } = require('./token.service');
const { toPublic } = require('./auth.service');
const AppError = require('../utils/AppError');
const { normalizePhone } = require('../utils/phone');
const { isOtpCountry } = require('../utils/countries');
const uploadsDir = path.join(__dirname, '../../uploads');

// Purani image disk se hatao (sirf apne /uploads folder ki file)

const removeFile = (url) => {
  if (!url || !url.startsWith('/uploads/')) return;
  fs.unlink(path.join(uploadsDir, path.basename(url)), () => {});
};

async function updateProfile(userId, d, file) {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');
  const newImage = file ? `/uploads/${file.filename}` : undefined;

  try {
    const data = {};
    if (d.firstName !== undefined) data.firstName = d.firstName;
    if (d.lastName !== undefined) data.lastName = d.lastName;

    if (d.email !== undefined && d.email !== user.email) {
      const other = await User.findByEmail(d.email);
      if (other && other.id !== user.id) throw new AppError('Email already in use', 409, 'DUPLICATE');
      data.email = d.email;
    }
    if (d.phone !== undefined) {
      const phone = normalizePhone(d.phone, user.country); // user ki country ka valid number
      if (phone !== user.phone) {
        if (isOtpCountry(user.country)) throw new AppError('Phone is your login ID and cannot be changed here', 400, 'PHONE_LOCKED');
        const other = await User.findByPhone(phone);
        if (other && other.id !== user.id) throw new AppError('Phone already in use', 409, 'DUPLICATE');
        data.phone = phone;
      }
    }
    if (newImage) data.profileImage = newImage;
    else if (d.removeImage) data.profileImage = null;

    await User.updateProfile(userId, data);
    if (newImage || d.removeImage) removeFile(user.profile_image);
  } catch (e) {
    if (file) removeFile(newImage); // update fail => nayi upload hui file hata do
    throw e;
  }
  return toPublic(await User.findById(userId));
}

async function changePassword(userId, { currentPassword, newPassword }, meta) {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');
  if (!user.password_hash) {
    throw new AppError('Password is not enabled for your account (mobile OTP login)', 400, 'PASSWORD_NOT_SET');
  }
  if (!(await bcrypt.compare(currentPassword, user.password_hash))) {
    throw new AppError('Current password is incorrect', 400, 'INVALID_PASSWORD');
  }
  if (await bcrypt.compare(newPassword, user.password_hash)) {
    throw new AppError('New password must be different from current password', 422, 'SAME_PASSWORD');
  }
  await User.setPassword(userId, await bcrypt.hash(newPassword, 12));
  await RefreshToken.revokeAllForUser(userId); // baaki devices logout
  return issueTokens(user, meta); // is device ke liye naye tokens
}

async function sendContactMessage(userId, { subject, message }) {
  return Contact.create({ userId, subject, message });
}

module.exports = { updateProfile, changePassword, sendContactMessage };