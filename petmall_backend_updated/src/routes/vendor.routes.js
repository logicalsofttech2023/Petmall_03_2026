const router = require('express').Router();
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/auth');
const uploadPrivate = require('../middlewares/uploadPrivate');
const v = require('../validators/vendor.validator');
const c = require('../controllers/vendor.controller');

router.use(authenticate);

router.post('/apply', validate(v.apply), c.apply);
router.get('/me', c.getMine);
router.patch('/me', validate(v.updateProfile), c.updateMine);
router.post('/documents', uploadPrivate, validate(v.uploadDoc), c.uploadDocument);
router.delete('/documents/:id', validate(v.idParam, 'params'), c.deleteDocument);
router.post('/submit', c.submit);

module.exports = router;