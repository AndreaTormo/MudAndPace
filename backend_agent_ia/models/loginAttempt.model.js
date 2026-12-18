const mongoose = require('mongoose');

const loginAttemptSchema = new mongoose.Schema(
  {
    scope: { type: String, enum: ['user', 'ip'], required: true },
    key: { type: String, required: true, trim: true, maxlength: 120 },
    failedCount: { type: Number, default: 0, min: 0 },
    otpRequired: { type: Boolean, default: false },
    lastFailedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true }
  },
  {
    versionKey: false,
    collection: 'login_attempts',
    timestamps: { createdAt: 'created_At', updatedAt: 'updated_at' }
  }
);

loginAttemptSchema.index({ scope: 1, key: 1 }, { unique: true });
loginAttemptSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports =
  mongoose.models.LoginAttempt ?? mongoose.model('LoginAttempt', loginAttemptSchema);
