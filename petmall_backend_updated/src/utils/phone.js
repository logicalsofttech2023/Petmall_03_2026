const { parsePhoneNumberFromString } = require('libphonenumber-js');
const AppError = require('./AppError');
const { OTP_COUNTRIES } = require('./countries');

const invalid = () => new AppError('Invalid phone number for selected country', 422, 'INVALID_PHONE');

// Register: number selected country ka hona chahiye. Returns E.164 (+919876543210)
function normalizePhone(raw, country) {
  const p = parsePhoneNumberFromString(String(raw), country);
  if (!p || !p.isValid() || p.country !== country) throw invalid();
  return p.number;
}

// OTP login/verify: number kisi OTP country (default India) ka hona chahiye
function normalizeOtpPhone(raw) {
  const [first] = OTP_COUNTRIES;
  const p = parsePhoneNumberFromString(String(raw), first);
  if (!p || !p.isValid() || !OTP_COUNTRIES.has(p.country)) {
    throw new AppError('OTP login is not available for this number', 422, 'INVALID_PHONE');
  }
  return p.number;
}

module.exports = { normalizePhone, normalizeOtpPhone };
