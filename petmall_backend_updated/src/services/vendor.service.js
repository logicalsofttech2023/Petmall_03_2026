const fs = require('fs');
const path = require('path');
const Vendor = require('../models/vendor.model');
const User = require('../models/user.model');
const mail = require('./mail.service');
const AppError = require('../utils/AppError');
const { KYC_DIR } = require('../middlewares/uploadPrivate');

const removeFile = (name) => name && fs.unlink(path.join(KYC_DIR, path.basename(name)), () => {});
const notify = (user, subject, text) =>
  mail.sendMail({ to: user.email, subject, text }).catch((e) => console.error('Mail failed:', e.message));

const mine = async (userId) => {
  const v = await Vendor.findByUser(userId);
  if (!v) throw new AppError('You have not applied as a vendor', 404, 'NOT_A_VENDOR');
  return v;
};
const mustBeEditable = (v) => {
  if (!['draft', 'rejected'].includes(v.status)) {
    throw new AppError(`Not allowed while application is ${v.status}`, 409, 'NOT_EDITABLE');
  }
};

async function snapshot(vendor) {
  const user = await User.findById(vendor.userId);
  return {
    vendor,
    documents: await Vendor.documents(vendor.id),
    documentTypes: await Vendor.typesFor(user.country),
  };
}

// ===================== Vendor side =====================
async function apply(userId, d) {
  const user = await User.findById(userId);
  if (!user || user.role !== 'user') throw new AppError('Not allowed', 403, 'FORBIDDEN');
  if (await Vendor.findByUser(userId)) throw new AppError('You have already applied', 409, 'ALREADY_APPLIED');
  const id = await Vendor.create(userId, d);
  return snapshot(await Vendor.findById(id));
}

const getMine = async (userId) => snapshot(await mine(userId));

async function updateMine(userId, d) {
  const v = await mine(userId);
  if (['pending', 'suspended'].includes(v.status)) {
    throw new AppError(`Not allowed while application is ${v.status}`, 409, 'NOT_EDITABLE');
  }
  if (v.status === 'approved' && (d.businessName !== undefined || d.businessType !== undefined)) {
    throw new AppError('Business name/type cannot be changed after approval. Contact support.', 403, 'LOCKED');
  }
  await Vendor.update(v.id, d);
  return snapshot(await Vendor.findById(v.id));
}

async function uploadDocument(userId, { typeId }, file) {
  if (!file) throw new AppError('Document file is required (field: document)', 400, 'FILE_REQUIRED');
  try {
    const v = await mine(userId);
    mustBeEditable(v);
    const user = await User.findById(userId);
    const types = await Vendor.typesFor(user.country);
    if (!types.some((t) => t.id === typeId)) throw new AppError('Invalid document type for your country', 422, 'INVALID_TYPE');
    const old = await Vendor.upsertDoc({
      vendorId: v.id, typeId, fileName: file.filename,
      originalName: file.originalname?.slice(0, 190), mime: file.mimetype,
    });
    removeFile(old);
  } catch (e) {
    removeFile(file.filename);
    throw e;
  }
  return Vendor.documents((await mine(userId)).id);
}

async function deleteDocument(userId, docId) {
  const v = await mine(userId);
  mustBeEditable(v);
  const doc = await Vendor.findDoc(docId, v.id);
  if (!doc) throw new AppError('Document not found', 404, 'NOT_FOUND');
  await Vendor.removeDoc(doc.id);
  removeFile(doc.file_name);
}

async function submit(userId) {
  const v = await mine(userId);
  mustBeEditable(v);
  const user = await User.findById(userId);
  const docs = await Vendor.documents(v.id);
  const missing = (await Vendor.typesFor(user.country)).filter((t) => t.isRequired && !docs.some((d) => d.typeId === t.id));
  if (missing.length) throw new AppError(`Missing documents: ${missing.map((t) => t.name).join(', ')}`, 422, 'DOCS_MISSING');
  if (docs.some((d) => d.status === 'rejected')) {
    throw new AppError('Re-upload the rejected documents before submitting', 422, 'DOCS_REJECTED');
  }
  await Vendor.submit(v.id);
  return snapshot(await Vendor.findById(v.id));
}

// ===================== Admin side =====================
const adminList = (q) => Vendor.list(q);

async function adminGet(vendorId) {
  const v = await Vendor.findById(vendorId);
  if (!v) throw new AppError('Vendor not found', 404, 'NOT_FOUND');
  const owner = await User.findById(v.userId);
  return {
    ...(await snapshot(v)),
    owner: { id: owner.id, name: `${owner.first_name} ${owner.last_name}`, email: owner.email, phone: owner.phone, country: owner.country },
  };
}

async function adminDocFile(vendorId, docId) {
  const doc = await Vendor.findDoc(docId, vendorId);
  if (!doc) throw new AppError('Document not found', 404, 'NOT_FOUND');
  return { filePath: path.join(KYC_DIR, path.basename(doc.file_name)), mime: doc.mime };
}

async function adminReviewDoc(vendorId, docId, { status, reason }) {
  const v = await Vendor.findById(vendorId);
  if (!v) throw new AppError('Vendor not found', 404, 'NOT_FOUND');
  if (v.status !== 'pending') throw new AppError('Documents can be reviewed only while application is pending', 409, 'NOT_PENDING');
  if (!(await Vendor.findDoc(docId, vendorId))) throw new AppError('Document not found', 404, 'NOT_FOUND');
  await Vendor.setDocStatus(docId, status, status === 'rejected' ? reason : null);
}

const TRANSITIONS = { pending: ['approved', 'rejected'], approved: ['suspended'], suspended: ['approved'] };

async function adminReviewVendor(vendorId, { status, reason }, adminId) {
  const v = await Vendor.findById(vendorId);
  if (!v) throw new AppError('Vendor not found', 404, 'NOT_FOUND');
  if (!(TRANSITIONS[v.status] || []).includes(status)) {
    throw new AppError(`Cannot change status from ${v.status} to ${status}`, 409, 'INVALID_TRANSITION');
  }
  const user = await User.findById(v.userId);
  if (status === 'approved') {
    const docs = await Vendor.documents(v.id);
    const notOk = (await Vendor.typesFor(user.country)).filter(
      (t) => t.isRequired && !docs.some((d) => d.typeId === t.id && d.status === 'approved')
    );
    if (notOk.length) throw new AppError(`Approve these documents first: ${notOk.map((t) => t.name).join(', ')}`, 422, 'DOCS_NOT_APPROVED');
  }
  await Vendor.setStatus(v.id, status, status === 'approved' ? null : reason, adminId);

  const msg = {
    approved: 'Your Petmall vendor account is approved. You can now list your services.',
    rejected: `Your vendor application was rejected: ${reason}. Please fix and submit again.`,
    suspended: `Your vendor account has been suspended: ${reason}.`,
  }[status];
  notify(user, `Petmall vendor application: ${status}`, msg);
  return Vendor.findById(v.id);
}

module.exports = {
  apply, getMine, updateMine, uploadDocument, deleteDocument, submit,
  adminList, adminGet, adminDocFile, adminReviewDoc, adminReviewVendor,
};