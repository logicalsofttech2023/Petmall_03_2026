const Page = require('../models/page.model');
const Faq = require('../models/faq.model');
const Banner = require('../models/banner.model');
const Category = require('../models/category.model');
const SubCategory = require('../models/subCategory.model');
const AppError = require('../utils/AppError');

// Website par dikhne wala data - sirf active records

const getBanners = () => Banner.listActive();
const getFaqs = () => Faq.listActive();

// Categories + unki sub categories (nested)

async function getCategories() {
  const [cats, subs] = await Promise.all([Category.listActive(), SubCategory.listActive()]);
  return cats.map((c) => ({ ...c, subCategories: subs.filter((s) => s.categoryId === c.id) }));
}

async function getSubCategories(categoryId) {
  const cat = await Category.findById(categoryId);
  if (!cat || !cat.isActive) throw new AppError('Category not found', 404, 'NOT_FOUND');
  return SubCategory.listActive(categoryId);
}

// Terms & Conditions
const getTerms = () => getActivePage('terms-and-conditions');

// Privacy Policy
const getPrivacy = () => getActivePage('privacy-policy');

async function getActivePage(slug) {
  const page = await Page.findActiveBySlug(slug);
  if (!page) throw new AppError('Page not found', 404, 'NOT_FOUND');
  return page;
}

module.exports = { getTerms, getPrivacy, getBanners, getFaqs, getCategories, getSubCategories };
