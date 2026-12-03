const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/auth.service');
const adminService = require('../services/admin.service');

exports.login = asyncHandler(async (req, res) => {
  const meta = { ip: req.ip, ua: req.headers['user-agent'] };
  res.json({ success: true, ...(await authService.loginWithPassword(req.body, 'admin', meta)) });
});


exports.me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: await authService.me(req.user.id) });
});


exports.dashboard = asyncHandler(async (_req, res) => {
  res.json({ success: true, ...(await adminService.dashboard()) });
});


exports.listUsers = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await adminService.listUsers(req.query)) });
});


exports.getUser = asyncHandler(async (req, res) => {
  res.json({ success: true, user: await adminService.getUser(Number(req.params.id)) });
});


exports.updateUserStatus = asyncHandler(async (req, res) => {
  await adminService.updateStatus(req.user, Number(req.params.id), req.body.status);
  res.json({ success: true, message: `User ${req.body.status}` });
});


exports.createAdmin = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, id: await adminService.createAdmin(req.body) });
});


// ===================== Content management =====================

const idOf = (req) => Number(req.params.id);


// ---------- Terms & Conditions / Privacy Policy ----------
exports.listPages = asyncHandler(async (_req, res) => {
  res.json({ success: true, pages: await adminService.listPages() });
});


exports.getPage = asyncHandler(async (req, res) => {
  res.json({ success: true, page: await adminService.getPage(req.params.slug) });
});


// Add + update dono isi se
exports.savePage = asyncHandler(async (req, res) => {
  res.json({ success: true, page: await adminService.savePage(req.params.slug, req.body, req.user.id) });
});


// ---------- Image upload (multer middleware pehle chalta hai) ----------
exports.uploadImage = (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, code: 'NO_FILE', message: 'image file required (field name: image)' });
  }
  res.status(201).json({ success: true, url: `/uploads/${req.file.filename}` });
};


// ---------- FAQ ----------
exports.listFaqs = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await adminService.listFaqs(req.query)) });
});


exports.getFaq = asyncHandler(async (req, res) => {
  res.json({ success: true, faq: await adminService.getFaq(idOf(req)) });
});


exports.createFaq = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, faq: await adminService.createFaq(req.body) });
});


exports.updateFaq = asyncHandler(async (req, res) => {
  res.json({ success: true, faq: await adminService.updateFaq(idOf(req), req.body) });
});


exports.toggleFaq = asyncHandler(async (req, res) => {
  res.json({ success: true, faq: await adminService.toggleFaq(idOf(req)) });
});


exports.deleteFaq = asyncHandler(async (req, res) => {
  await adminService.deleteFaq(idOf(req));
  res.json({ success: true, message: 'FAQ deleted' });
});


// ---------- Banner ----------
exports.listBanners = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await adminService.listBanners(req.query)) });
});


exports.getBanner = asyncHandler(async (req, res) => {
  res.json({ success: true, banner: await adminService.getBanner(idOf(req)) });
});


exports.createBanner = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, banner: await adminService.createBanner(req.body) });
});


exports.updateBanner = asyncHandler(async (req, res) => {
  res.json({ success: true, banner: await adminService.updateBanner(idOf(req), req.body) });
});


exports.toggleBanner = asyncHandler(async (req, res) => {
  res.json({ success: true, banner: await adminService.toggleBanner(idOf(req)) });
});


exports.deleteBanner = asyncHandler(async (req, res) => {
  await adminService.deleteBanner(idOf(req));
  res.json({ success: true, message: 'Banner deleted' });
});


// ---------- Category ----------
exports.listCategories = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await adminService.listCategories(req.query)) });
});


exports.getCategory = asyncHandler(async (req, res) => {
  res.json({ success: true, category: await adminService.getCategory(idOf(req)) });
});


exports.createCategory = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, category: await adminService.createCategory(req.body) });
});


exports.updateCategory = asyncHandler(async (req, res) => {
  res.json({ success: true, category: await adminService.updateCategory(idOf(req), req.body) });
});


exports.toggleCategory = asyncHandler(async (req, res) => {
  res.json({ success: true, category: await adminService.toggleCategory(idOf(req)) });
});


exports.deleteCategory = asyncHandler(async (req, res) => {
  await adminService.deleteCategory(idOf(req));
  res.json({ success: true, message: 'Category deleted' });
});


// ---------- Sub category ----------
exports.listSubCategories = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await adminService.listSubCategories(req.query)) });
});


exports.getSubCategory = asyncHandler(async (req, res) => {
  res.json({ success: true, subCategory: await adminService.getSubCategory(idOf(req)) });
});


exports.createSubCategory = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, subCategory: await adminService.createSubCategory(req.body) });
});


exports.updateSubCategory = asyncHandler(async (req, res) => {
  res.json({ success: true, subCategory: await adminService.updateSubCategory(idOf(req), req.body) });
});


exports.toggleSubCategory = asyncHandler(async (req, res) => {
  res.json({ success: true, subCategory: await adminService.toggleSubCategory(idOf(req)) });
});


exports.deleteSubCategory = asyncHandler(async (req, res) => {
  await adminService.deleteSubCategory(idOf(req));
  res.json({ success: true, message: 'Sub category deleted' });
});
