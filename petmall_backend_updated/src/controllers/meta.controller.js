const { listCountries } = require('../utils/countries');

const countries = listCountries(); // ek baar banao

exports.countries = (_req, res) => res.json({ success: true, countries });
