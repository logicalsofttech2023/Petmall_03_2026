const { z } = require('zod');

const text = (min, max) => z.string().trim().min(min).max(max);
const body = {
  businessName: text(2, 120),
  businessType: z.enum(['individual', 'company']),
  description: z.string().trim().max(500).optional(),
  address: text(5, 500),
  city: text(2, 100),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
};

module.exports = {
  apply: z.object({ ...body, businessType: body.businessType.default('individual') }),
  updateProfile: z.object(body).partial().refine((o) => Object.keys(o).length > 0, 'Nothing to update'),
  uploadDoc: z.object({ typeId: z.coerce.number().int().positive() }),
  idParam: z.object({ id: z.coerce.number().int().positive() }),

  // ----- admin -----
  list: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(['draft', 'pending', 'approved', 'rejected', 'suspended']).optional(),
    search: z.string().trim().max(100).optional(),
  }),
  reviewDoc: z
    .object({ status: z.enum(['approved', 'rejected']), reason: z.string().trim().max(255).optional() })
    .refine((d) => d.status === 'approved' || d.reason, { path: ['reason'], message: 'Reason is required' }),
  reviewVendor: z
    .object({ status: z.enum(['approved', 'rejected', 'suspended']), reason: z.string().trim().max(300).optional() })
    .refine((d) => d.status === 'approved' || d.reason, { path: ['reason'], message: 'Reason is required' }),
};