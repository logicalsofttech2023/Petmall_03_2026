require('dotenv').config();

// Koi fixed country list nahi: duniya ki har country (ISO-2) allowed hai.
// Sirf rules config me hain:
//   OTP_LOGIN_COUNTRIES (.env, default "IN") => in countries me mobile OTP login, password nahi
//   baaki sab countries => email + password;


const { getCountries, getCountryCallingCode } = require('libphonenumber-js');
const postalCodes = require('postal-codes-js');

const ALL = new Set(getCountries());
const OTP_COUNTRIES = new Set(
  (process.env.OTP_LOGIN_COUNTRIES || 'IN').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean)
);
// Jin countries me postal code system hota hi nahi
const NO_POSTAL = new Set(['AE', 'QA', 'HK', 'AO', 'BS', 'BZ', 'FJ', 'GH', 'KI', 'NR', 'TL', 'TV', 'VU', 'ZW']);

const isValidCountry = (c) => ALL.has(c);
const isOtpCountry = (c) => OTP_COUNTRIES.has(c);
const postalRequired = (c) => !NO_POSTAL.has(c);

// Jahan library ka rule dheela ho, wahan strict override
const POSTAL_OVERRIDE = { IN: /^[1-9][0-9]{5}$/ };

function isValidPostal(country, code) {
  if (POSTAL_OVERRIDE[country]) return POSTAL_OVERRIDE[country].test(code);
  const r = postalCodes.validate(country, code);
  if (r === true) return true;
  // Library ko country na pata ho to simple generic check
  if (typeof r === 'string' && /unknown|not supported|invalid.*country/i.test(r)) {
    return /^[A-Za-z0-9][A-Za-z0-9\- ]{1,10}$/.test(code);
  }
  return false;
}

function listCountries() {
  const names = new Intl.DisplayNames(['en'], { type: 'region' });
  return [...ALL]
    .map((code) => ({
      code,
      name: names.of(code),
      dial: '+' + getCountryCallingCode(code),
      otpLogin: isOtpCountry(code),
      postalRequired: postalRequired(code),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

module.exports = { isValidCountry, isOtpCountry, postalRequired, isValidPostal, listCountries, OTP_COUNTRIES };
