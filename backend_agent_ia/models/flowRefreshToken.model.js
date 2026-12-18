const mongoose = require('mongoose');

const flowRefreshTokenSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    jti: { type: String, required: true, unique: true, index: true },
    tokenHash: { type: String, required: true, select: false },
    familyId: { type: String, default: null, index: true },
    expiresAt: { type: Date, required: true },
    ip: { type: String, default: null },
    userAgent: { type: String, default: null }
  },
  {
    versionKey: false,
    collection: 'refresh_tokens',
    timestamps: { createdAt: 'created_At', updatedAt: 'updated_at' }
  }
);

module.exports =
  mongoose.models.FlowRefreshToken ??
  mongoose.model('FlowRefreshToken', flowRefreshTokenSchema);
