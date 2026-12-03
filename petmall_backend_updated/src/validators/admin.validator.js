const { z } = require('zod');

exports.listUsers = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  country: z.string().trim().toUpperCase().length(2).optional(),
  status: z.enum(['pending', 'active', 'blocked', 'deactivated']).optional(),
});

exports.updateStatus = z.object({ status: z.enum(['active', 'blocked', 'deactivated']) });

exports.createAdmin = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(10).max(72),
});

// ===================== Content management =====================
const flag = z.union([z.boolean(), z.literal(0), z.literal(1)]).transform((v) => (v ? 1 : 0));
const imageUrl = z.string().trim().min(1).max(500);
const optUrl = z.string().trim().max(500).nullable().optional().transform((v) => v || null);
const sort = z.coerce.number().int().min(0).max(100000);

exports.contentList = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  isActive: z.enum(['0', '1']).optional(),
  categoryId: z.coerce.number().int().positive().optional(), // sirf sub-categories ke liye
});

// Terms & Conditions / Privacy Policy (ek hi API: add + update)
exports.page = z.object({
  title: z.string().trim().min(1).max(190),
  description: z.string().min(1).max(500000),
  isActive: flag.optional(),
});

exports.faq = z.object({
  question: z.string().trim().min(3).max(500),
  answer: z.string().trim().min(1).max(10000),
  sortOrder: sort.optional(),
  isActive: flag.optional(),
});
exports.faqUpdate = exports.faq.partial();

exports.banner = z.object({
  title: z.string().trim().max(190).nullable().optional(),
  imageUrl,
  linkUrl: optUrl,
  sortOrder: sort.optional(),
  isActive: flag.optional(),
});
exports.bannerUpdate = exports.banner.partial();

exports.category = z.object({
  name: z.string().trim().min(1).max(120),
  imageUrl,
  isActive: flag.optional(),
});
exports.categoryUpdate = exports.category.partial();

exports.subCategory = z.object({
  categoryId: z.coerce.number().int().positive(),
  name: z.string().trim().min(1).max(120),
  imageUrl,
  isActive: flag.optional(),
});
exports.subCategoryUpdate = exports.subCategory.partial();
