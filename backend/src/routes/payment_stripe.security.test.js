const request = require('supertest');

jest.setTimeout(30000);

const app = require('../app');

const originalSecret = process.env.STRIPE_WEBHOOK_SECRET;
const originalKey = process.env.STRIPE_SECRET_KEY;

function postWebhook() {
  return request(app)
    .post('/api/v1/payments_stripe/webhook/stripe')
    .set('Content-Type', 'application/json')
    .set('Stripe-Signature', 't=1,v1=deadbeef')
    .send({ id: 'evt_test', type: 'payment_intent.succeeded' });
}

describe('Stripe webhook security', () => {
  afterEach(() => {
    if (originalSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
    else process.env.STRIPE_WEBHOOK_SECRET = originalSecret;
    if (originalKey === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = originalKey;
  });

  test('responde 503 si el webhook no está configurado', async () => {
    delete process.env.STRIPE_WEBHOOK_SECRET;
    delete process.env.STRIPE_SECRET_KEY;

    const res = await postWebhook();

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('STRIPE_WEBHOOK_NOT_CONFIGURED');
  });

  test('responde 503 si falta la clave secreta de Stripe', async () => {
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
    delete process.env.STRIPE_SECRET_KEY;

    const res = await postWebhook();

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('STRIPE_WEBHOOK_NOT_CONFIGURED');
  });

  test('responde 400 con una firma inválida', async () => {
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
    process.env.STRIPE_SECRET_KEY = 'sk_test_dummy';

    const res = await postWebhook();

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_WEBHOOK_SIGNATURE');
  });
});
