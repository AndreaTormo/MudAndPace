const { createHash } = require('crypto');
const { z } = require('zod');
const idempotencyKeyRepository = require('../repositories/idempotencyKey.repository');
const { AppError, normalizeAppError } = require('../utils/appError');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const versionedHeaderSchema = z
  .object({
    key: z.string().regex(UUID_REGEX),
    expectedVersion: z.coerce.number().int().min(0)
  })
  .strict();

const keyOnlyHeaderSchema = z
  .object({
    key: z.string().regex(UUID_REGEX)
  })
  .strict();

function stableValue(value) {
  if (Array.isArray(value)) {
    return value.map(stableValue);
  }
  if (value && typeof value === 'object') {
    return Object.keys(value)
      .sort()
      .reduce((result, key) => {
        result[key] = stableValue(value[key]);
        return result;
      }, {});
  }
  return value ?? null;
}

function requestFingerprint(req, path) {
  const payload = {
    method: req.method,
    path,
    body: stableValue(req.body ?? {})
  };
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function idempotencyFor(scope, options = {}) {
  const requireVersion = options.requireVersion !== false;

  return async function idempotencyMiddleware(req, res, next) {
    try {
      const schema = requireVersion ? versionedHeaderSchema : keyOnlyHeaderSchema;
      const rawHeaders = requireVersion
        ? { key: req.get('Idempotency-Key'), expectedVersion: req.get('X-Expected-Version') }
        : { key: req.get('Idempotency-Key') };

      const parsed = schema.safeParse(rawHeaders);

      if (!parsed.success) {
        const details = [{ path: 'Idempotency-Key', message: 'Debe ser un UUID válido' }];
        if (requireVersion) {
          details.push({ path: 'X-Expected-Version', message: 'Debe ser un entero mayor o igual que 0' });
        }
        throw new AppError('Cabeceras de idempotencia inválidas', 400, 'IDEMPOTENCY_REQUIRED', details);
      }

      const path = `${req.baseUrl}${req.path}`;
      const { key, expectedVersion } = parsed.data;
      const requestHash = requestFingerprint(req, path);
      const existing = await idempotencyKeyRepository.findCompleted(req.user.id, key, scope);

      if (existing) {
        if (existing.requestHash !== requestHash) {
          throw new AppError(
            'La clave de idempotencia ya se usó con otros datos',
            409,
            'IDEMPOTENCY_KEY_REUSED'
          );
        }
        return res.status(existing.statusCode).json(existing.response);
      }

      req.idempotency = {
        key,
        scope,
        expectedVersion,
        method: req.method,
        path,
        requestHash
      };
      return next();
    } catch (error) {
      return next(normalizeAppError(error));
    }
  };
}

module.exports = {
  cart: idempotencyFor('cart'),
  checkout: idempotencyFor('checkout'),
  paymentConfirm: idempotencyFor('payment_confirm', { requireVersion: false })
};
