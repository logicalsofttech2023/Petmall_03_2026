const router = require('express').Router();

const vv = require('../validators/vendor.validator');
const vc = require('../controllers/vendor.controller');

const validate = require('../middlewares/validate');
const { authenticate, authorize } = require('../middlewares/auth');
const { authLimiter } = require('../middlewares/rateLimit');
const userValidator = require('../validators/user.validator');
const v = require('../validators/admin.validator');
const c = require('../controllers/admin.controller');
const upload = require('../middlewares/upload');
const imageField = require('../middlewares/imageField');

// Public
router.post('/auth/login', authLimiter, validate(userValidator.loginPassword), c.login);

// Neeche sab routes ke liye admin token chahiye
router.use(authenticate, authorize('admin', 'superadmin'));

router.get('/me', c.me);
router.get('/dashboard', c.dashboard);
router.get('/users', validate(v.listUsers, 'query'), c.listUsers);
router.get('/users/:id(\\d+)', c.getUser);
router.patch('/users/:id(\\d+)/status', validate(v.updateStatus), c.updateUserStatus);
router.post('/admins', authorize('superadmin'), validate(v.createAdmin), c.createAdmin);


// ===== Vendor KYC (manual) =====
router.get('/vendors', validate(vv.list, 'query'), vc.adminList);
router.get('/vendors/:id(\\d+)', vc.adminGet);
router.get('/vendors/:id(\\d+)/documents/:docId(\\d+)/file', vc.adminDocFile);
router.patch('/vendors/:id(\\d+)/documents/:docId(\\d+)', validate(vv.reviewDoc), vc.adminReviewDoc);
router.patch('/vendors/:id(\\d+)/status', validate(vv.reviewVendor), vc.adminReviewVendor);

// ===== Content management =====
router.post('/upload', upload, c.uploadImage); // form-data, field: image -> { url }

// ----- Terms & Conditions / Privacy Policy (slug: terms-and-conditions | privacy-policy) -----
router.get('/pages', c.listPages);
router.get('/pages/:slug', c.getPage);
router.put('/pages/:slug', validate(v.page), c.savePage); // add + update

// ----- FAQ -----
router.get('/faqs', validate(v.contentList, 'query'), c.listFaqs);
router.post('/faqs', validate(v.faq), c.createFaq);
router.get('/faqs/:id(\\d+)', c.getFaq);
router.put('/faqs/:id(\\d+)', validate(v.faqUpdate), c.updateFaq);
router.patch('/faqs/:id(\\d+)/toggle', c.toggleFaq); // active <-> inactive
router.delete('/faqs/:id(\\d+)', c.deleteFaq);

// ----- Banner -----
router.get('/banners', validate(v.contentList, 'query'), c.listBanners);
router.post('/banners', upload, imageField, validate(v.banner), c.createBanner);
router.get('/banners/:id(\\d+)', c.getBanner);
router.put('/banners/:id(\\d+)', upload, imageField, validate(v.bannerUpdate), c.updateBanner);
router.patch('/banners/:id(\\d+)/toggle', c.toggleBanner); // active <-> inactive
router.delete('/banners/:id(\\d+)', c.deleteBanner);

// ----- Category -----
router.get('/categories', validate(v.contentList, 'query'), c.listCategories);
router.post('/categories', upload, imageField, validate(v.category), c.createCategory);
router.get('/categories/:id(\\d+)', c.getCategory);
router.put('/categories/:id(\\d+)', upload, imageField, validate(v.categoryUpdate), c.updateCategory);
router.patch('/categories/:id(\\d+)/toggle', c.toggleCategory); // active <-> inactive
router.delete('/categories/:id(\\d+)', c.deleteCategory);

// ----- Sub category -----
router.get('/sub-categories', validate(v.contentList, 'query'), c.listSubCategories);
router.post('/sub-categories', upload, imageField, validate(v.subCategory), c.createSubCategory);
router.get('/sub-categories/:id(\\d+)', c.getSubCategory);
router.put('/sub-categories/:id(\\d+)', upload, imageField, validate(v.subCategoryUpdate), c.updateSubCategory);
router.patch('/sub-categories/:id(\\d+)/toggle', c.toggleSubCategory); // active <-> inactive
router.delete('/sub-categories/:id(\\d+)', c.deleteSubCategory);

module.exports = router;