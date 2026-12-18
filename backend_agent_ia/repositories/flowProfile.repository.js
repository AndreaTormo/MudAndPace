const FlowProfile = require('../models/flowProfile.model');

function findByUserId(userId) {
  return FlowProfile.findOne({ userId, deleted_at: null });
}

module.exports = { findByUserId };
