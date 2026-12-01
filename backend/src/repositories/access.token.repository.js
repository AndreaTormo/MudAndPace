const AccessToken = require('../models/access.token.model');

class AccessTokenRepository {
  async create(data) {
    return AccessToken.create(data);
  }

  async findActiveByJti(jti, tokenHash) {
    const query = { jti, expiresAt: { $gt: new Date() } };
    if (tokenHash) query.tokenHash = tokenHash;
    return AccessToken.findOne(query).select('+tokenHash');
  }

  async findByJti(jti) {
    return AccessToken.findOne({ jti }).select('+tokenHash');
  }

  async findByUserId(userId) {
    return AccessToken.find({ userId }).sort({ created_At: -1 });
  }

  async deleteByJti(jti) {
    return AccessToken.deleteOne({ jti });
  }

  async deleteByFamily(familyId) {
    if (!familyId) return { deletedCount: 0 };
    return AccessToken.deleteMany({ familyId });
  }

  async deleteAllByUserId(userId) {
    return AccessToken.deleteMany({ userId });
  }

  async deleteExpired() {
    return AccessToken.deleteMany({ expiresAt: { $lte: new Date() } });
  }
}

module.exports = new AccessTokenRepository();
