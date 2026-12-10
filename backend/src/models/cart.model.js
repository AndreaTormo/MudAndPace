const mongoose = require('mongoose');

const cartSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    total: { type: Number, default: 0, min: 0 },
    total_items: { type: Number, default: 0, min: 0 },
    version: { type: Number, required: true, default: 0, min: 0 },
    status: { type: String, enum: ['active', 'processed', 'cancelled'], default: 'active', index: true },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
    processedAt: { type: Date, default: null }
  },
  {
    collection: 'cart',
    timestamps: { createdAt: 'created_At', updatedAt: 'updated_at' },
    versionKey: false
  }
);

cartSchema.index({ user_id: 1 }, { unique: true });

module.exports = mongoose.model('Cart', cartSchema);
