const mongoose = require('mongoose');

const verificationCodeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    purpose: {
      type: String,
      enum: ['password_reset', 'login_otp'],
      required: true,
      index: true
    },
    codeHash: { type: String, required: true, select: false },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0, min: 0 },
    maxAttempts: { type: Number, default: 5, min: 1 },
    lastSentAt: { type: Date, default: null },
    challengeHash: { type: String, default: null, select: false, index: true },
    delivery: { type: String, enum: ['whatsapp', 'email'], default: null },
    ip: { type: String, default: null },
    consumedAt: { type: Date, default: null, index: true }
  },
  {
    versionKey: false,
    collection: 'verification_codes',
    timestamps: { createdAt: 'created_At', updatedAt: 'updated_at' }
  }
);

verificationCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
verificationCodeSchema.index({ userId: 1, purpose: 1 });

module.exports =
  mongoose.models.VerificationCode ??
  mongoose.model('VerificationCode', verificationCodeSchema);
