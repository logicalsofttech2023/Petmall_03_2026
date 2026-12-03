const router = require('express').Router();
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/auth');
const { authLimiter } = require('../middlewares/rateLimit');
const v = require('../validators/user.validator');
const c = require('../controllers/user.controller');
const upload = require('../middlewares/upload');
const pc = require('../controllers/profile.controller');


// ===== Auth =====
router.post('/auth/register', authLimiter, validate(v.register), c.register);

router.post('/auth/login', authLimiter, validate(v.loginPassword), c.login);                        // USA / UK / UAE
router.post('/auth/login/otp/request', authLimiter, validate(v.loginOtpRequest), c.requestLoginOtp); // India
router.post('/auth/login/otp/verify', authLimiter, validate(v.loginOtpVerify), c.verifyLoginOtp);    // India


router.post('/auth/password/forgot', authLimiter, validate(v.forgotPassword), c.forgotPassword);
router.post('/auth/password/reset', authLimiter, validate(v.resetPassword), c.resetPassword);


router.post('/auth/refresh', validate(v.refreshToken), c.refresh);
router.post('/auth/logout', validate(v.refreshToken), c.logout);

router.get('/auth/me', authenticate, c.me);


// ===== Profile & Addresses (login chahiye) =====
router.patch('/profile', authenticate, upload, validate(v.updateProfile), pc.updateProfile);
router.post('/profile/change-password', authenticate, authLimiter, validate(v.changePassword), pc.changePassword);

router.post('/account/deactivate', authenticate, authLimiter, validate(v.confirmAccount), pc.deactivateAccount);
router.post('/account/delete', authenticate, authLimiter, validate(v.confirmAccount), pc.deleteAccount);


router.get('/addresses', authenticate, pc.listAddresses);
router.post('/addresses', authenticate, validate(v.createAddress), pc.createAddress);
router.patch('/addresses/:id', authenticate, validate(v.idParam, 'params'), validate(v.updateAddress), pc.updateAddress);
router.patch('/addresses/:id/default', authenticate, validate(v.idParam, 'params'), pc.setDefaultAddress);
router.delete('/addresses/:id', authenticate, validate(v.idParam, 'params'), pc.deleteAddress);


// ===== Website content (public, login nahi chahiye) =====

router.get('/terms-and-conditions', c.getTerms);
router.get('/privacy-policy', c.getPrivacy);
router.get('/faqs', c.getFaqs);
router.get('/banners', c.getBanners);
router.get('/categories', c.getCategories);                              // sub categories ke saath
router.get('/categories/:id(\\d+)/sub-categories', c.getSubCategories);

module.exports = router;
