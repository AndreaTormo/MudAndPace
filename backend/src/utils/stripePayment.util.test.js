const { toCents, assertStripeEventMatchesPayment } = require('./stripePayment.util');

const payment = {
  _id: 'payment-1',
  orderId: 'order-1',
  amount: 50,
  currency: 'EUR'
};
const order = { _id: 'order-1', amount: 50, currency: 'EUR' };

function event(overrides = {}) {
  return {
    amount_received: 5000,
    currency: 'eur',
    metadata: { orderId: 'order-1', paymentId: 'payment-1' },
    ...overrides
  };
}

describe('stripe payment validation', () => {
  test('toCents redondea a céntimos', () => {
    expect(toCents(50)).toBe(5000);
    expect(toCents(19.99)).toBe(1999);
  });

  test('acepta un evento que coincide con el pago y el pedido', () => {
    expect(() =>
      assertStripeEventMatchesPayment({
        payment,
        order,
        dataObject: event(),
        eventType: 'payment_intent.succeeded'
      })
    ).not.toThrow();
  });

  test('acepta checkout.session.completed con amount_total', () => {
    expect(() =>
      assertStripeEventMatchesPayment({
        payment,
        order,
        dataObject: event({ amount_received: undefined, amount_total: 5000 }),
        eventType: 'checkout.session.completed'
      })
    ).not.toThrow();
  });

  test('rechaza importe distinto', () => {
    expect(() =>
      assertStripeEventMatchesPayment({
        payment,
        order,
        dataObject: event({ amount_received: 4999 }),
        eventType: 'payment_intent.succeeded'
      })
    ).toThrow('Los datos del pago en Stripe no coinciden con el pedido');
  });

  test('rechaza moneda distinta', () => {
    expect(() =>
      assertStripeEventMatchesPayment({
        payment,
        order,
        dataObject: event({ currency: 'usd' }),
        eventType: 'payment_intent.succeeded'
      })
    ).toThrow('Los datos del pago en Stripe no coinciden con el pedido');
  });

  test('rechaza orderId de metadata distinto', () => {
    expect(() =>
      assertStripeEventMatchesPayment({
        payment,
        order,
        dataObject: event({ metadata: { orderId: 'order-2', paymentId: 'payment-1' } }),
        eventType: 'payment_intent.succeeded'
      })
    ).toThrow('Los datos del pago en Stripe no coinciden con el pedido');
  });

  test('rechaza paymentId de metadata distinto', () => {
    expect(() =>
      assertStripeEventMatchesPayment({
        payment,
        order,
        dataObject: event({ metadata: { orderId: 'order-1', paymentId: 'payment-2' } }),
        eventType: 'payment_intent.succeeded'
      })
    ).toThrow('Los datos del pago en Stripe no coinciden con el pedido');
  });

  test('ignora eventos que no son de éxito', () => {
    expect(() =>
      assertStripeEventMatchesPayment({
        payment,
        order,
        dataObject: {},
        eventType: 'payment_intent.payment_failed'
      })
    ).not.toThrow();
  });
});
