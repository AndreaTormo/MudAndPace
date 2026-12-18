const crypto = require('crypto');
const { AppError } = require('../utils/appError');

function digest(value) {
  return crypto.createHash('sha256').update(String(value)).digest();
}

function sameKey(provided, expected) {
  return crypto.timingSafeEqual(digest(provided), digest(expected));
}

function internalKey(req, res, next) {
  const expected = process.env.INTERNAL_API_KEY;

  if (!expected) {
    return next(
      new AppError(
        'La autenticación interna no está configurada',
        503,
        'INTERNAL_AUTH_NOT_CONFIGURED'
      )
    );
  }

  const provided = req.get('x-internal-key');

  if (!provided || !sameKey(provided, expected)) {
    return next(new AppError('Internal authorization required', 401, 'INTERNAL_UNAUTHORIZED'));
  }

  return next();
}

module.exports = internalKey;
