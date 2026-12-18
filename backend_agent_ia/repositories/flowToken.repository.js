const AccessToken = require('../models/accessToken.model');
const FlowRefreshToken = require('../models/flowRefreshToken.model');

async function deleteAllByUserId(userId) {
  await Promise.all([
    AccessToken.deleteMany({ userId }),
    FlowRefreshToken.deleteMany({ userId })
  ]);
}

module.exports = { deleteAllByUserId };
