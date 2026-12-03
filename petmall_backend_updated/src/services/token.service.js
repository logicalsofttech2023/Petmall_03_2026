const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const RefreshToken = require('../models/refreshToken.model');
const { jwt: cfg } = require('../config/env');

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

async function issueTokens(user, meta = {}) {
  const accessToken = jwt.sign({ sub: user.id, role: user.role }, cfg.accessSecret, { expiresIn: cfg.accessExpires });
  const refreshToken = jwt.sign({ sub: user.id, jti: crypto.randomUUID() }, cfg.refreshSecret, {
    expiresIn: `${cfg.refreshDays}d`,
  });
  await RefreshToken.create({
    userId: user.id, tokenHash: sha256(refreshToken), days: cfg.refreshDays, ua: meta.ua, ip: meta.ip,
  });
  return { accessToken, refreshToken };
}

module.exports = { issueTokens, sha256 };
