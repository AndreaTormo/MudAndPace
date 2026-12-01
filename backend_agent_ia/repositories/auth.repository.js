const AccessToken = require('../models/accessToken.model');
const User = require('../models/analysisUser.model');

class AuthRepository {
  async findActiveAccessTokenByJti(jti, tokenHash) {
    const query = { jti, expiresAt: { $gt: new Date() } };
    if (tokenHash) query.tokenHash = tokenHash;
    return AccessToken.findOne(query).select('+tokenHash').lean();
  }

  async findUserById(id) {
    return User.findById(id).lean();
  }
}

module.exports = new AuthRepository();
