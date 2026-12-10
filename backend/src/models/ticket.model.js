const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    orderItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'OrderItem', required: true, index: true },
    departureId: { type: mongoose.Schema.Types.ObjectId, ref: 'Departure', required: true, index: true },
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', default: null, index: true },
    variantName: { type: String, trim: true, maxlength: 80, default: null },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    seatIndex: { type: Number, required: true, min: 1 },
    bibNumber: { type: Number, required: true, min: 1 },
    participant: {
      firstName: { type: String, required: true, trim: true, maxlength: 80 },
      lastName: { type: String, required: true, trim: true, maxlength: 80 },
      documentId: { type: String, required: true, trim: true, maxlength: 40 },
      birthDate: { type: Date, default: null },
      email: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
      phone: { type: String, trim: true, maxlength: 40, default: '' }
    },
    amount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      required: true,
      enum: ['pending_payment', 'confirmed', 'expired', 'cancelled'],
      default: 'pending_payment',
      index: true
    },
    expiresAt: { type: Date, required: true, index: true },
    confirmedAt: { type: Date, default: null },
    expiredAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null }
  },
  { timestamps: { createdAt: 'created_At', updatedAt: 'updated_at' }, versionKey: false }
);

ticketSchema.index({ orderItemId: 1, seatIndex: 1 }, { unique: true });
ticketSchema.index(
  { departureId: 1, bibNumber: 1 },
  { unique: true, partialFilterExpression: { bibNumber: { $type: 'number' } } }
);
ticketSchema.index({ departureId: 1, code: 1 });
ticketSchema.index({ userId: 1, created_At: -1 });
ticketSchema.index({ status: 1, expiresAt: 1 });
ticketSchema.index({ departureId: 1, status: 1 });

module.exports = mongoose.model('Ticket', ticketSchema);
