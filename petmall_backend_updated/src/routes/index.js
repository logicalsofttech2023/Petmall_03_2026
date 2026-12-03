const router = require('express').Router();

router.get('/health', (_req, res) => res.json({ success: true, status: 'ok' }));
router.use('/meta', require('./meta.routes'));
router.use('/admin', require('./admin.routes'));
router.use('/vendor', require('./vendor.routes'));
router.use('/', require('./user.routes')); // /auth/* + website content

module.exports = router;
