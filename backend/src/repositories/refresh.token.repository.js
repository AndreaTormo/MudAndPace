const RefreshToken = require('../models/refresh.token.model');

class RefreshTokenRepository {
  async create(data) {
    return RefreshToken.create(data);
  }

  async findActiveByJti(jti, tokenHash) {
    const query = { jti, expiresAt: { $gt: new Date() } };
    if (tokenHash) query.tokenHash = tokenHash;
    return RefreshToken.findOne(query).select('+tokenHash');
  }

  async findByJti(jti, tokenHash) {
    const query = { jti };
    if (tokenHash) query.tokenHash = tokenHash;
    return RefreshToken.findOne(query).select('+tokenHash');
  }

  async findByUserId(userId) {
    return RefreshToken.find({ userId }).sort({ created_At: -1 });
  }

  async deleteByJti(jti) {
    return RefreshToken.deleteOne({ jti });
  }

  async deleteByFamily(familyId) {
    if (!familyId) return { deletedCount: 0 };
    return RefreshToken.deleteMany({ familyId });
  }

  async deleteAllByUserId(userId) {
    return RefreshToken.deleteMany({ userId });
  }

  async deleteExpired() {
    return RefreshToken.deleteMany({ expiresAt: { $lte: new Date() } });
  }
}

module.exports = new RefreshTokenRepository();
