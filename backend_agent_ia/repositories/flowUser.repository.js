const FlowUser = require('../models/flowUser.model');

function findByEmail(email, options = {}) {
  const query = FlowUser.findOne({ email: String(email).toLowerCase(), deleted_at: null });
  if (options.withPassword) query.select('+passwordHash');
  return query;
}

function findById(id) {
  return FlowUser.findOne({ _id: id, deleted_at: null });
}

function updatePassword(id, passwordHash) {
  return FlowUser.findByIdAndUpdate(
    id,
    { $set: { passwordHash }, $inc: { tokenVersion: 1 } },
    { new: true, runValidators: true }
  );
}

module.exports = { findByEmail, findById, updatePassword };
