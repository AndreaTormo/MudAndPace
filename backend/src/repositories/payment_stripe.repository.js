const PaymentStripe = require('../models/payment_stripe.model');

class PaymentStripeRepository {
  async upsertByPaymentId(paymentId, data, session) {
    return PaymentStripe.findOneAndUpdate(
      { paymentId },
      { $set: { ...data, paymentId } },
      { new: true, upsert: true, runValidators: true, session }
    );
  }
}

module.exports = new PaymentStripeRepository();
