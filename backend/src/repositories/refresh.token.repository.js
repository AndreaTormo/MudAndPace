const RefreshToken = require('../models/refresh.token.model');

class RefreshTokenRepository {
  async create(data) {
    return RefreshToken.create(data);
  }

  async findActiveByJti(jti, tokenHash) {
    const query = { jti, revokedAt: null, expiresAt: { $gt: new Date() } };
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

  async rotateByJti(jti, replacedByJti) {
    return RefreshToken.findOneAndUpdate(
      { jti, revokedAt: null, expiresAt: { $gt: new Date() } },
      { $set: { revokedAt: new Date(), replacedByJti } },
      { new: true }
    );
  }

  async revokeFamily(familyId) {
    if (!familyId) return { modifiedCount: 0 };
    return RefreshToken.updateMany(
      { familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  }

  async extendFamilyExpiry(familyId, expiresAt) {
    return RefreshToken.updateMany({ familyId }, { $set: { expiresAt } });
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
}

module.exports = new RefreshTokenRepository();
