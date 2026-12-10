const paymentPaypalRepository = require('../repositories/payment_paypal.repository');

class CheckoutPaypalService {
  async saveDetail(paymentId, data) {
    return paymentPaypalRepository.upsertByPaymentId(paymentId, data);
  }

  async findByPaymentId(paymentId) {
    return paymentPaypalRepository.findByPaymentId(paymentId);
  }
}

module.exports = new CheckoutPaypalService();
