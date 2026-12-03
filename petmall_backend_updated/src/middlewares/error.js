const fs = require('fs');
const { isProd } = require('../config/env');


exports.notFound = (req, res) =>
  res.status(404).json({ success: false, code: 'NOT_FOUND', message: `Route ${req.originalUrl} not found` });


// eslint-disable-next-line no-unused-vars


exports.errorHandler = (err, req, res, _next) => {
  // request fail hui to upload ho chuki image delete kar do (orphan files na bachein)
  if (req.file && req.file.path) fs.unlink(req.file.path, () => {});
  if (err.name === 'MulterError') {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 10MB or smaller' : err.message;
    return res.status(400).json({ success: false, code: err.code, message: msg });
  }
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ success: false, code: 'DUPLICATE', message: 'Email or phone already registered' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, code: 'INVALID_JSON', message: 'Invalid JSON body' });
  }
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    success: false,
    code: err.code || 'SERVER_ERROR',
    message: status >= 500 && isProd ? 'Something went wrong' : err.message,
    ...(err.details && { details: err.details }),
  });
};