const mongoose = require('mongoose');

const flowUserSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true },
    passwordHash: { type: String, select: false },
    role: { type: String, enum: ['USER', 'ADMIN'], default: 'USER' },
    status: { type: String, enum: ['active', 'inactive', 'blocked'], default: 'active' },
    isActive: { type: Boolean, default: true },
    tokenVersion: { type: Number, default: 0 },
    deleted_at: { type: Date, default: null }
  },
  {
    versionKey: false,
    collection: 'users'
  }
);

module.exports = mongoose.models.FlowUser ?? mongoose.model('FlowUser', flowUserSchema);
