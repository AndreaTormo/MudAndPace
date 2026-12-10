const mongoose = require('mongoose');

const paymentStripeSchema = new mongoose.Schema(
  {
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', required: true, unique: true },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    paymentIntentId: { type: String, required: true, trim: true, unique: true },
    intentStatus: { type: String, default: null, trim: true },
    lastWebhookEventId: { type: String, default: null, trim: true },
    simulation: { type: Boolean, default: false }
  },
  { timestamps: { createdAt: 'created_At', updatedAt: 'updated_at' }, versionKey: false }
);

module.exports = mongoose.model('PaymentStripe', paymentStripeSchema, 'payment_stripe');
