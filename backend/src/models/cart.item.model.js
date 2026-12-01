const mongoose = require('mongoose');

const cartItemSchema = new mongoose.Schema(
  {
    cart_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Cart', required: true },
    departure_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Departure', required: true },
    quantity: { type: Number, required: true, min: 1 },
    stock: { type: Number, required: true, min: 0 },
    price: { type: Number, required: true, min: 0 },
    total_price: { type: Number, required: true, min: 0 }
  },
  {
    collection: 'cart_item',
    timestamps: { createdAt: 'created_At', updatedAt: 'updated_at' },
    versionKey: false
  }
);

cartItemSchema.index({ cart_id: 1, departure_id: 1 }, { unique: true });
cartItemSchema.index({ departure_id: 1 });

module.exports = mongoose.model('CartItem', cartItemSchema);
