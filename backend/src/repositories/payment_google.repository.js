const PaymentGoogle = require('../models/payment_google.model');

class PaymentGoogleRepository {
  async upsertByPaymentId(paymentId, data, session) {
    return PaymentGoogle.findOneAndUpdate(
      { paymentId },
      { $set: { ...data, paymentId } },
      { new: true, upsert: true, runValidators: true, session }
    );
  }

  async findByPaymentId(paymentId, session) {
    const query = PaymentGoogle.findOne({ paymentId });
    if (session) query.session(session);
    return query;
  }
}

module.exports = new PaymentGoogleRepository();
