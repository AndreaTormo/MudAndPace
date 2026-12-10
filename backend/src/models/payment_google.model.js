const mongoose = require('mongoose');

const paymentGoogleSchema = new mongoose.Schema(
  {
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', required: true, unique: true },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    googleTransactionId: { type: String, required: true, trim: true, unique: true },
    methodType: { type: String, default: 'CARD', trim: true },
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

module.exports = mongoose.model('PaymentGoogle', paymentGoogleSchema, 'payment_google');
