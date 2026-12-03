const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/user.model');
const RefreshToken = require('../models/refreshToken.model');
const AppError = require('../utils/AppError');
const Page = require('../models/page.model');
const Faq = require('../models/faq.model');
const Banner = require('../models/banner.model');
const Category = require('../models/category.model');
const SubCategory = require('../models/subCategory.model');
const { toPublic } = require('./auth.service');

const dashboard = () => User.stats();

async function listUsers(query) {
  const { total, list } = await User.list(query);
  return { page: query.page, limit: query.limit, total, users: list.map(toPublic) };
}

async function getUser(id) {
  const user = await User.findById(id);
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');
  return toPublic(user);
}

async function updateStatus(actor, id, status) {
  if (id === actor.id) throw new AppError('You cannot change your own status', 400, 'SELF_ACTION');
  const target = await User.findById(id);
  if (!target) throw new AppError('User not found', 404, 'NOT_FOUND');
  if (target.role !== 'user' && actor.role !== 'superadmin') {
    throw new AppError('Only superadmin can change admin accounts', 403, 'FORBIDDEN');
  }
  await User.setStatus(id, status);
  if (status !== 'active') await RefreshToken.revokeAllForUser(id); // turant logout
}

async function createAdmin(d) {
  return User.create({
    firstName: d.firstName, lastName: d.lastName, email: d.email, country: 'IN',
    passwordHash: await bcrypt.hash(d.password, 12),
    role: 'admin', status: 'active', isEmailVerified: true,
    referralCode: 'ADM' + crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 7),
  });
}

// ===================== Content management =====================
const notFound = (what) => new AppError(`${what} not found`, 404, 'NOT_FOUND');

// unique key (jaise category name) repeat ho to 409
const dup = async (fn) => {
  try {
    return await fn();
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new AppError('Already exists', 409, 'DUPLICATE');
    throw e;
  }
};

// ---------- Terms & Conditions / Privacy Policy ----------
const assertPageSlug = (slug) => {
  if (!Page.SLUGS.includes(slug)) throw notFound('Page');
};

const listPages = () => Page.list();

async function getPage(slug) {
  assertPageSlug(slug);
  const page = await Page.findBySlug(slug);
  if (!page) throw notFound('Page');
  return page;
}

// Ek hi function: row nahi hai to add, hai to update
async function savePage(slug, data, adminId) {
  assertPageSlug(slug);
  const cur = await Page.findBySlug(slug);
  await Page.upsert(slug, { ...data, isActive: data.isActive ?? cur?.isActive ?? 1 }, adminId);
  return Page.findBySlug(slug);
}

// ---------- FAQ ----------
async function listFaqs(q) {
  const { total, list } = await Faq.list(q);
  return { page: q.page, limit: q.limit, total, faqs: list };
}

async function getFaq(id) {
  const row = await Faq.findById(id);
  if (!row) throw notFound('FAQ');
  return row;
}

async function createFaq(data) {
  const id = await Faq.create(data);
  return Faq.findById(id);
}

async function updateFaq(id, data) {
  await getFaq(id);
  await Faq.update(id, data);
  return Faq.findById(id);
}

async function toggleFaq(id) {
  const row = await getFaq(id);
  await Faq.update(id, { isActive: row.isActive ? 0 : 1 });
  return Faq.findById(id);
}

async function deleteFaq(id) {
  if (!(await Faq.remove(id))) throw notFound('FAQ');
}

// ---------- Banner ----------

async function listBanners(q) {
  const { total, list } = await Banner.list(q);
  return { page: q.page, limit: q.limit, total, banners: list };
}

async function getBanner(id) {
  const row = await Banner.findById(id);
  if (!row) throw notFound('Banner');
  return row;
}

async function createBanner(data) {
  const id = await Banner.create(data);
  return Banner.findById(id);
}

async function updateBanner(id, data) {
  await getBanner(id);
  await Banner.update(id, data);
  return Banner.findById(id);
}

async function toggleBanner(id) {
  const row = await getBanner(id);
  await Banner.update(id, { isActive: row.isActive ? 0 : 1 });
  return Banner.findById(id);
}

async function deleteBanner(id) {
  if (!(await Banner.remove(id))) throw notFound('Banner');
}

// ---------- Category ----------

async function listCategories(q) {
  const { total, list } = await Category.list(q);
  return { page: q.page, limit: q.limit, total, categories: list };
}

async function getCategory(id) {
  const row = await Category.findById(id);
  if (!row) throw notFound('Category');
  return row;
}

async function createCategory(data) {
  const id = await dup(() => Category.create(data));
  return Category.findById(id);
}

async function updateCategory(id, data) {
  await getCategory(id);
  await dup(() => Category.update(id, data));
  return Category.findById(id);
}

async function toggleCategory(id) {
  const row = await getCategory(id);
  await Category.update(id, { isActive: row.isActive ? 0 : 1 });
  return Category.findById(id);
}

async function deleteCategory(id) {
  if (!(await Category.remove(id))) throw notFound('Category');
}

// ---------- Sub category ----------

async function listSubCategories(q) {
  const { total, list } = await SubCategory.list(q);
  return { page: q.page, limit: q.limit, total, subCategories: list };
}

async function getSubCategory(id) {
  const row = await SubCategory.findById(id);
  if (!row) throw notFound('Sub category');
  return row;
}

async function createSubCategory(data) {
  if (data.categoryId !== undefined && !(await Category.exists(data.categoryId))) throw notFound('Category');
  const id = await dup(() => SubCategory.create(data));
  return SubCategory.findById(id);
}

async function updateSubCategory(id, data) {
  await getSubCategory(id);
  if (data.categoryId !== undefined && !(await Category.exists(data.categoryId))) throw notFound('Category');
  await dup(() => SubCategory.update(id, data));
  return SubCategory.findById(id);
}

async function toggleSubCategory(id) {
  const row = await getSubCategory(id);
  await SubCategory.update(id, { isActive: row.isActive ? 0 : 1 });
  return SubCategory.findById(id);
}

async function deleteSubCategory(id) {
  if (!(await SubCategory.remove(id))) throw notFound('Sub category');
}

module.exports = {
  dashboard, listUsers, getUser, updateStatus, createAdmin,
  listPages, getPage, savePage,
  listFaqs, getFaq, createFaq, updateFaq, toggleFaq, deleteFaq,
  listBanners, getBanner, createBanner, updateBanner, toggleBanner, deleteBanner,
  listCategories, getCategory, createCategory, updateCategory, toggleCategory, deleteCategory,
  listSubCategories, getSubCategory, createSubCategory, updateSubCategory, toggleSubCategory, deleteSubCategory,
};
