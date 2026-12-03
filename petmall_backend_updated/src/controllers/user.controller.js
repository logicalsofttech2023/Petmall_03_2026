const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/auth.service');
const userService = require('../services/user.service');

const meta = (req) => ({ ip: req.ip, ua: req.headers['user-agent'] });


exports.register = asyncHandler(async (req, res) => {
  const r = await authService.register(req.body);
  res.status(201).json({
    success: true,
    loginMethod: r.loginMethod, // 'otp' (India) | 'password' (baaki countries)
    message: 'Registration successful. Please login.',
  });
});


exports.requestLoginOtp = asyncHandler(async (req, res) => {
  const r = await authService.requestLoginOtp(req.body);
  res.json({
    success: true,
    message: 'If the number is registered, an OTP has been sent',
    ...(r.devOtp && { otp: r.devOtp }), // sirf development me
  });
});


exports.verifyLoginOtp = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await authService.verifyLoginOtp(req.body, meta(req))) });
});


exports.login = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await authService.loginWithPassword(req.body, 'user', meta(req))) });
});


exports.refresh = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await authService.refresh(req.body, meta(req))) });
});


exports.forgotPassword = asyncHandler(async (req, res) => {
  const r = await authService.forgotPassword(req.body);
  res.json({
    success: true,
    message: 'If the email is registered, a reset code has been sent',
    ...(r.devOtp && { otp: r.devOtp }),
  });
});


exports.resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body);
  res.json({ success: true, message: 'Password updated. Please login with your new password.' });
});


exports.logout = asyncHandler(async (req, res) => {
  await authService.logout(req.body);
  res.json({ success: true, message: 'Logged out' });
});


exports.me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: await authService.me(req.user.id) });
});


// ===================== Website content (login nahi chahiye) =====================


// Terms & Conditions
exports.getTerms = asyncHandler(async (_req, res) => {
  const page = await userService.getTerms();
  res.json({ success: true, page });
});


// Privacy Policy
exports.getPrivacy = asyncHandler(async (_req, res) => {
  const page = await userService.getPrivacy();
  res.json({ success: true, page });
});


// FAQ
exports.getFaqs = asyncHandler(async (_req, res) => {
  const faqs = await userService.getFaqs();
  res.json({ success: true, faqs });
});


// Banners
exports.getBanners = asyncHandler(async (_req, res) => {
  const banners = await userService.getBanners();
  res.json({ success: true, banners });
});


// Categories (sub categories ke saath)
exports.getCategories = asyncHandler(async (_req, res) => {
  const categories = await userService.getCategories();
  res.json({ success: true, categories });
});


// Ek category ki sub categories
exports.getSubCategories = asyncHandler(async (req, res) => {
  const subCategories = await userService.getSubCategories(Number(req.params.id));
  res.json({ success: true, subCategories });
});
