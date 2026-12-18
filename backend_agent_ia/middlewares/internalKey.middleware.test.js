const internalKey = require('./internalKey.middleware');

function run(headers = {}) {
  const req = { get: (name) => headers[name.toLowerCase()] };
  const res = {};
  return new Promise((resolve) => {
    internalKey(req, res, (error) => resolve(error));
  });
}

describe('internalKey middleware', () => {
  const original = process.env.INTERNAL_API_KEY;

  afterEach(() => {
    if (original === undefined) delete process.env.INTERNAL_API_KEY;
    else process.env.INTERNAL_API_KEY = original;
  });

  test('responde 503 si no hay clave configurada', async () => {
    delete process.env.INTERNAL_API_KEY;

    const error = await run({ 'x-internal-key': 'anything' });

    expect(error.statusCode).toBe(503);
    expect(error.code).toBe('INTERNAL_AUTH_NOT_CONFIGURED');
  });

  test('rechaza una clave incorrecta o ausente', async () => {
    process.env.INTERNAL_API_KEY = 'secret-key';

    const missing = await run({});
    const wrong = await run({ 'x-internal-key': 'other-key' });

    expect(missing.statusCode).toBe(401);
    expect(missing.code).toBe('INTERNAL_UNAUTHORIZED');
    expect(wrong.statusCode).toBe(401);
  });

  test('permite la clave correcta', async () => {
    process.env.INTERNAL_API_KEY = 'secret-key';

    const error = await run({ 'x-internal-key': 'secret-key' });

    expect(error).toBeUndefined();
  });
});
