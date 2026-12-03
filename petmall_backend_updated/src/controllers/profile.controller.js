const asyncHandler = require('../utils/asyncHandler');
const profile = require('../services/profile.service');
const address = require('../services/address.service');
const account = require('../services/account.service');
const meta = (req) => ({ ip: req.ip, ua: req.headers['user-agent'] });

exports.updateProfile = asyncHandler(async (req, res) => {
  res.json({ success: true, user: await profile.updateProfile(req.user.id, req.body, req.file) });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const tokens = await profile.changePassword(req.user.id, req.body, meta(req));
  res.json({ success: true, message: 'Password changed', ...tokens });
});

exports.listAddresses = asyncHandler(async (req, res) => {
  res.json({ success: true, addresses: await address.list(req.user.id) });
});

exports.createAddress = asyncHandler(async (req, res) => {
  const r = await address.create(req.user.id, req.body);
  res.status(r.created ? 201 : 200).json({ success: true, created: r.created, address: r.address });
});

exports.updateAddress = asyncHandler(async (req, res) => {
  res.json({ success: true, address: await address.update(req.user.id, req.params.id, req.body) });
});

exports.setDefaultAddress = asyncHandler(async (req, res) => {
  res.json({ success: true, address: await address.makeDefault(req.user.id, req.params.id) });
});

exports.deleteAddress = asyncHandler(async (req, res) => {
  await address.remove(req.user.id, req.params.id);
  res.json({ success: true, message: 'Address deleted' });
});

exports.deactivateAccount = asyncHandler(async (req, res) => {
  await account.deactivate(req.user.id, req.body);
  res.json({ success: true, message: 'Account deactivated. Login again anytime to reactivate.' });
});

exports.deleteAccount = asyncHandler(async (req, res) => {
  const r = await account.requestDeletion(req.user.id, req.body);
  res.json({
    success: true,
    message: `Account scheduled for deletion. Login within ${r.deleteAfterDays} days to cancel.`,
  });
});