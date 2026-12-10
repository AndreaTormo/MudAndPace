const { AppError } = require('./appError');

function toCents(amount) {
  return Math.round(Number(amount) * 100);
}

function paymentMismatch() {
  return new AppError(
    'Los datos del pago en Stripe no coinciden con el pedido',
    409,
    'STRIPE_PAYMENT_MISMATCH'
  );
}

function assertStripeEventMatchesPayment({ payment, order, dataObject, eventType }) {
  const successEvent =
    eventType === 'payment_intent.succeeded' || eventType === 'checkout.session.completed';
  if (!successEvent) return;

  if (!payment) throw paymentMismatch();

  const paymentOrderId = payment.orderId ? String(payment.orderId) : null;
  const orderId = order?._id ? String(order._id) : paymentOrderId;
  if (!orderId || !paymentOrderId || orderId !== paymentOrderId) {
    throw paymentMismatch();
  }

  const metadataOrderId = dataObject?.metadata?.orderId;
  if (metadataOrderId && String(metadataOrderId) !== orderId) {
    throw paymentMismatch();
  }

  const metadataPaymentId = dataObject?.metadata?.paymentId;
  if (metadataPaymentId && String(metadataPaymentId) !== String(payment._id)) {
    throw paymentMismatch();
  }

  const expectedCents = toCents(payment.amount);
  if (order && toCents(order.amount) !== expectedCents) {
    throw paymentMismatch();
  }

  const receivedCents = Number(
    dataObject?.amount_received ?? dataObject?.amount_total ?? dataObject?.amount
  );
  if (!Number.isInteger(receivedCents) || receivedCents !== expectedCents) {
    throw paymentMismatch();
  }

  const expectedCurrency = String(payment.currency || order?.currency || '').toLowerCase();
  const receivedCurrency = String(dataObject?.currency ?? '').toLowerCase();
  if (!receivedCurrency || receivedCurrency !== expectedCurrency) {
    throw paymentMismatch();
  }
}

module.exports = { toCents, assertStripeEventMatchesPayment };
