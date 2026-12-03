const AppError = require('../utils/AppError');


module.exports = (schema, source = 'body') => (req, _res, next) => {
  const r = schema.safeParse(req[source]);
  if (!r.success) {
    const details = r.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return next(Object.assign(new AppError('Validation failed', 422, 'VALIDATION_ERROR'), { details }));
  }
  req[source] = r.data;
  next();
};
