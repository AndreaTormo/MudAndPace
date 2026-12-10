const mongoose = require('mongoose');

const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

const idempotencyKeySchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    scope: {
      type: String,
      required: true,
      enum: ['cart', 'checkout', 'payment_confirm', 'stripe_webhook'],
      default: 'cart'
    },
    method: { type: String, required: true, enum: ['POST', 'PATCH', 'DELETE'] },
    path: { type: String, required: true },
    requestHash: { type: String, required: true },
    statusCode: { type: Number, required: true },
    response: { type: mongoose.Schema.Types.Mixed, required: true },
    resultVersion: { type: Number, required: true, min: 0 },
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + IDEMPOTENCY_TTL_MS)
    }
  },
  {
    collection: 'idempotency_keys',
    timestamps: { createdAt: 'created_At', updatedAt: 'updated_at' },
    versionKey: false
  }
);

idempotencyKeySchema.index({ user_id: 1, scope: 1, key: 1 }, { unique: true });
idempotencyKeySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('IdempotencyKey', idempotencyKeySchema);
