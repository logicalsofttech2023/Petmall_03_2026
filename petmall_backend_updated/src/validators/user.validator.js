const { z } = require('zod');
const { isValidCountry, isOtpCountry, postalRequired, isValidPostal } = require('../utils/countries');

const country = z.string().trim().toUpperCase().length(2).refine(isValidCountry, 'Unsupported country');
const name = z.string().trim().min(1, 'Required').max(60);
const email = z.string().trim().toLowerCase().email('Invalid email').max(190);
const phone = z.string().trim().min(8, 'Invalid phone');
const otp = z.string().regex(/^\d{6}$/, 'OTP must be 6 digits');

const password = z
  .string()
  .min(8, 'Min 8 characters')
  .max(72)
  .regex(/[A-Z]/, 'Needs an uppercase letter')
  .regex(/[a-z]/, 'Needs a lowercase letter')
  .regex(/\d/, 'Needs a number')
  .regex(/[^A-Za-z0-9]/, 'Needs a special character');

const register = z
  .object({
    firstName: name,
    lastName: name,
    email,
    country,
    phone: z.string().trim().optional(),
    postalCode: z.string().trim().max(12).optional(),
    password: z.string().optional(),
    referralCode: z.string().trim().toUpperCase().max(12).optional().or(z.literal('')),
  })
  .superRefine((d, ctx) => {
        const add = (path, message) => ctx.addIssue({ path: [path], code: 'custom', message });

    if (isOtpCountry(d.country) && !d.phone) add('phone', 'Phone number is required');
    if (!isOtpCountry(d.country)) {
      const p = password.safeParse(d.password);
      if (!p.success) add('password', p.error.issues[0].message);
    }
    if (d.postalCode) {
      if (!isValidPostal(d.country, d.postalCode)) add('postalCode', 'Invalid postal code');
    } else if (postalRequired(d.country)) {
      add('postalCode', 'Postal code is required');
    }
  });

const bool = z.union([z.boolean(), z.enum(['true', 'false']).transform((v) => v === 'true')]);
const optText = (n) => z.string().trim().max(n).optional();
const addressBody = {
  address: z.string().trim().min(5).max(500),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  landmark: optText(190), city: optText(100), state: optText(100), pincode: optText(12),
  addressType: z.enum(['home', 'work', 'other']).optional(),
  isDefault: z.boolean().optional(),
};

module.exports = {
  register,
  loginOtpRequest: z.object({ phone }),
  loginOtpVerify: z.object({ phone, otp }),
  loginPassword: z.object({ email, password: z.string().min(1, 'Password is required') }),
  refreshToken: z.object({ refreshToken: z.string().min(10) }),
  updateProfile: z.object({
    firstName: name.optional(), lastName: name.optional(), email: email.optional(),
    phone: phone.optional(), removeImage: bool.optional(),
  }),
  changePassword: z.object({ currentPassword: z.string().min(1, 'Required'), newPassword: password }),
  createAddress: z.object(addressBody),
  updateAddress: z.object(addressBody).partial().refine((o) => Object.keys(o).length > 0, 'Nothing to update'),
  idParam: z.object({ id: z.coerce.number().int().positive() }),
   confirmAccount: z.object({ password: z.string().optional(), otp: z.string().regex(/^\d{6}$/, 'OTP must be 6 digits').optional() }),
  forgotPassword: z.object({ email }),
  resetPassword: z.object({ email, otp, newPassword: password }),
};
