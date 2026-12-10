const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: 'EUR', uppercase: true, trim: true },
    method: {
      type: String,
      required: true,
      enum: ['simulated', 'stripe', 'paypal', 'google_pay'],
      default: 'stripe'
    },
    provider: {
      type: String,
      required: true,
      enum: ['simulated', 'stripe', 'paypal', 'google_pay'],
      default: 'stripe'
    },
    externalPaymentId: { type: String, default: null, trim: true },
    idempotencyKey: { type: String, default: null, trim: true },
    lastWebhookEventId: { type: String, default: null, trim: true },
    paidAt: { type: Date, default: null },
    failedAt: { type: Date, default: null },
    failureReason: { type: String, default: null, trim: true, maxlength: 500 },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'paid', 'failed', 'cancelled'],
      default: 'pending',
      index: true
    }
  },
  { timestamps: { createdAt: 'created_At', updatedAt: 'updated_at' }, versionKey: false }
);

paymentSchema.index(
  { externalPaymentId: 1 },
  { unique: true, partialFilterExpression: { externalPaymentId: { $type: 'string' } } }
);

module.exports = mongoose.model('Payment', paymentSchema);
