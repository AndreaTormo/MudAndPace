const paymentGoogleRepository = require('../repositories/payment_google.repository');

class CheckoutGoogleService {
  async saveDetail(paymentId, data) {
    return paymentGoogleRepository.upsertByPaymentId(paymentId, data);
  }

  async findByPaymentId(paymentId) {
    return paymentGoogleRepository.findByPaymentId(paymentId);
  }
}

module.exports = new CheckoutGoogleService();
