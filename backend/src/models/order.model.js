const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    cartId: { type: mongoose.Schema.Types.ObjectId, ref: 'Cart', required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: 'EUR', uppercase: true, trim: true },
    status: {
      type: String,
      enum: ['pending', 'paid', 'cancelled', 'failed'],
      default: 'pending',
      index: true
    }
  },
  { timestamps: { createdAt: 'created_At', updatedAt: 'updated_at' }, versionKey: false }
);

orderSchema.index({ userId: 1, created_At: -1 });
orderSchema.index({ cartId: 1, created_At: -1 });

module.exports = mongoose.model('Order', orderSchema);
