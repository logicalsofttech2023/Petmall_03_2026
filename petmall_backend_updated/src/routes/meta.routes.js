const router = require('express').Router();

const c = require('../controllers/meta.controller');

router.get('/countries', c.countries); // frontend country dropdown (code, name, dial, otpLogin, postalRequired)

module.exports = router;
