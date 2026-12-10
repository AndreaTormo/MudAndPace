const paymentRepository = require('../repositories/payment.repository');
const paymentStripeRepository = require('../repositories/payment_stripe.repository');

class CheckoutStripeService {
  async attachIntent(paymentId, { externalPaymentId, idempotencyKey = null }) {
    const attached = await paymentRepository.attachStripeIntent(paymentId, {
      externalPaymentId,
      idempotencyKey
    });
    if (attached) return attached;
    return paymentRepository.findById(paymentId);
  }

  async saveIntent(paymentId, data) {
    return paymentStripeRepository.upsertByPaymentId(paymentId, data);
  }
}

module.exports = new CheckoutStripeService();
