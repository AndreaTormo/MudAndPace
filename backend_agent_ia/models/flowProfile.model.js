const mongoose = require('mongoose');

const flowProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    firstName: { type: String, trim: true },
    lastName: { type: String, trim: true },
    phone: { type: String, trim: true },
    whatsappPhone: { type: String, trim: true },
    deleted_at: { type: Date, default: null }
  },
  {
    versionKey: false,
    collection: 'profiles'
  }
);

module.exports =
  mongoose.models.FlowProfile ?? mongoose.model('FlowProfile', flowProfileSchema);
