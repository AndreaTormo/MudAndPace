const PaymentPaypal = require('../models/payment_paypal.model');

class PaymentPaypalRepository {
  async upsertByPaymentId(paymentId, data, session) {
    return PaymentPaypal.findOneAndUpdate(
      { paymentId },
      { $set: { ...data, paymentId } },
      { new: true, upsert: true, runValidators: true, session }
    );
  }

  async findByPaymentId(paymentId, session) {
    const query = PaymentPaypal.findOne({ paymentId });
    if (session) query.session(session);
    return query;
  }
}

module.exports = new PaymentPaypalRepository();
