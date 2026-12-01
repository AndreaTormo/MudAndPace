jest.mock('../repositories/idempotencyKey.repository', () => ({
  findCompleted: jest.fn(),
  createCompleted: jest.fn()
}));

const idempotencyKeyRepository = require('../repositories/idempotencyKey.repository');
const idempotency = require('../middlewares/idempotency.middleware');

const USER_ID = '665a1b2c3d4e5f6071829301';
const DEPARTURE_ID = '665a1b2c3d4e5f6071829302';
const KEY = '123e4567-e89b-42d3-a456-426614174000';

function buildReq(overrides = {}) {
  const headers = {
    'Idempotency-Key': KEY,
    'X-Expected-Version': '0',
    ...(overrides.headers ?? {})
  };

  return {
    user: { id: USER_ID },
    method: 'POST',
    baseUrl: '/api/v1/cart',
    path: '/items',
    body: { departureId: DEPARTURE_ID },
    get: (name) => headers[name],
    ...overrides
  };
}

function buildRes() {
  const res = { statusCode: null, body: null };
  res.status = jest.fn((code) => {
    res.statusCode = code;
    return res;
  });
  res.json = jest.fn((body) => {
    res.body = body;
    return res;
  });
  return res;
}

describe('cartIdempotency middleware', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    idempotencyKeyRepository.findCompleted.mockResolvedValue(null);
  });

  test('rechaza cabeceras ausentes o inválidas', async () => {
    const req = buildReq({ headers: { 'Idempotency-Key': 'no-uuid' } });
    const res = buildRes();
    const next = jest.fn();

    await idempotency.cart(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 400, code: 'IDEMPOTENCY_REQUIRED' })
    );
    expect(idempotencyKeyRepository.findCompleted).not.toHaveBeenCalled();
  });

  test('prepara la clave y la versión esperada para la petición nueva', async () => {
    const req = buildReq();
    const res = buildRes();
    const next = jest.fn();

    await idempotency.cart(req, res, next);

    expect(req.idempotency).toMatchObject({
      key: KEY,
      expectedVersion: 0,
      method: 'POST',
      path: '/api/v1/cart/items'
    });
    expect(typeof req.idempotency.requestHash).toBe('string');
    expect(next).toHaveBeenCalledWith();
    expect(res.json).not.toHaveBeenCalled();
  });

  test('reproduce la respuesta guardada cuando coincide la huella', async () => {
    const response = { success: true, message: 'ok', data: { version: 1 } };

    const firstReq = buildReq();
    await idempotency.cart(firstReq, buildRes(), jest.fn());

    idempotencyKeyRepository.findCompleted.mockResolvedValue({
      key: KEY,
      requestHash: firstReq.idempotency.requestHash,
      statusCode: 201,
      response
    });

    const req = buildReq();
    const res = buildRes();
    const next = jest.fn();

    await idempotency.cart(req, res, next);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(response);
    expect(next).not.toHaveBeenCalled();
  });

  test('ignora la versión esperada al comparar la huella para permitir reintentos', async () => {
    const response = { success: true, message: 'ok', data: { version: 1 } };
    const firstReq = buildReq();
    await idempotency.cart(firstReq, buildRes(), jest.fn());

    idempotencyKeyRepository.findCompleted.mockResolvedValue({
      key: KEY,
      requestHash: firstReq.idempotency.requestHash,
      statusCode: 200,
      response
    });

    const req = buildReq({ headers: { 'X-Expected-Version': '3' } });
    const res = buildRes();
    const next = jest.fn();

    await idempotency.cart(req, res, next);

    expect(res.json).toHaveBeenCalledWith(response);
    expect(next).not.toHaveBeenCalled();
  });

  test('rechaza reutilizar la clave con otro cuerpo', async () => {
    idempotencyKeyRepository.findCompleted.mockResolvedValue({
      key: KEY,
      requestHash: 'otra-huella',
      statusCode: 200,
      response: {}
    });

    const req = buildReq();
    const res = buildRes();
    const next = jest.fn();

    await idempotency.cart(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 409, code: 'IDEMPOTENCY_KEY_REUSED' })
    );
    expect(res.json).not.toHaveBeenCalled();
  });
});
