const asyncHandler = require('../utils/asyncHandler');
const svc = require('../services/vendor.service');

// ----- vendor -----
exports.apply = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, ...(await svc.apply(req.user.id, req.body)) });
});
exports.getMine = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await svc.getMine(req.user.id)) });
});
exports.updateMine = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await svc.updateMine(req.user.id, req.body)) });
});
exports.uploadDocument = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, documents: await svc.uploadDocument(req.user.id, req.body, req.file) });
});
exports.deleteDocument = asyncHandler(async (req, res) => {
  await svc.deleteDocument(req.user.id, req.params.id);
  res.json({ success: true, message: 'Document deleted' });
});
exports.submit = asyncHandler(async (req, res) => {
  res.json({ success: true, message: 'Submitted for review', ...(await svc.submit(req.user.id)) });
});

// ----- admin -----
exports.adminList = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await svc.adminList(req.query)) });
});
exports.adminGet = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await svc.adminGet(req.params.id)) });
});
exports.adminDocFile = asyncHandler(async (req, res) => {
  const { filePath, mime } = await svc.adminDocFile(req.params.id, req.params.docId);
  res.set({
    'Content-Type': mime,
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': 'sandbox',
    'Cache-Control': 'private, no-store',
  });
  res.sendFile(filePath);
});
exports.adminReviewDoc = asyncHandler(async (req, res) => {
  await svc.adminReviewDoc(req.params.id, req.params.docId, req.body);
  res.json({ success: true, message: 'Document updated' });
});
exports.adminReviewVendor = asyncHandler(async (req, res) => {
  res.json({ success: true, vendor: await svc.adminReviewVendor(req.params.id, req.body, req.user.id) });
});