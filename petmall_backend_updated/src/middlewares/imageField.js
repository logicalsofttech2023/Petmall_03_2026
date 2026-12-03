// multipart upload ke baad: file -> req.body.imageUrl, aur form-data ki string values ko sahi type me badalta hai

module.exports = (req, _res, next) => {
  req.body = req.body || {};
  if (req.file) req.body.imageUrl = `/uploads/${req.file.filename}`;
  if (typeof req.body.isActive === 'string') {
    const v = req.body.isActive.toLowerCase();
    req.body.isActive = v === '1' || v === 'true' ? 1 : v === '0' || v === 'false' ? 0 : req.body.isActive;
  }
  next();
};