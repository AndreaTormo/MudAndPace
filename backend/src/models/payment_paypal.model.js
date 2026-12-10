const mongoose = require('mongoose');

const paymentPaypalSchema = new mongoose.Schema(
  {
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', required: true, unique: true },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    paypalOrderId: { type: String, required: true, trim: true, unique: true },
    payerEmail: { type: String, default: null, trim: true, maxlength: 254 },
    simulation: { type: Boolean, default: true },
    status: {
      type: String,
      required: true,
      enum: ['created', 'completed', 'failed'],
      default: 'completed'
    }
  },
  { timestamps: { createdAt: 'created_At', updatedAt: 'updated_at' }, versionKey: false }
);

module.exports = mongoose.model('PaymentPaypal', paymentPaypalSchema, 'payment_paypal');
