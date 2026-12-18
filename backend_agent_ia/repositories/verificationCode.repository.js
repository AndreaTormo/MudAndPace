const VerificationCode = require('../models/verificationCode.model');

async function invalidateActive(userId, purpose) {
  return VerificationCode.updateMany(
    { userId, purpose, consumedAt: null },
    { $set: { consumedAt: new Date() } }
  );
}

function create(data) {
  return VerificationCode.create(data);
}

function findActive(userId, purpose, now = new Date()) {
  return VerificationCode.findOne({
    userId,
    purpose,
    consumedAt: null,
    expiresAt: { $gt: now }
  })
    .sort({ created_At: -1 })
    .select('+codeHash +challengeHash');
}

function findByChallengeHash(challengeHash, now = new Date()) {
  return VerificationCode.findOne({
    challengeHash,
    purpose: 'login_otp',
    consumedAt: null,
    expiresAt: { $gt: now }
  }).select('+codeHash +challengeHash');
}

function incrementAttempts(id) {
  return VerificationCode.findByIdAndUpdate(
    id,
    { $inc: { attempts: 1 } },
    { new: true }
  ).select('+codeHash +challengeHash');
}

function updateChallenge(id, challengeHash, lastSentAt) {
  return VerificationCode.findByIdAndUpdate(
    id,
    { $set: { challengeHash, lastSentAt } },
    { new: true }
  );
}

function markConsumed(id) {
  return VerificationCode.findByIdAndUpdate(id, { $set: { consumedAt: new Date() } });
}

function remove(id) {
  return VerificationCode.findByIdAndDelete(id);
}

function removeActive(userId, purpose) {
  return VerificationCode.deleteMany({ userId, purpose, consumedAt: null });
}

module.exports = {
  invalidateActive,
  create,
  findActive,
  findByChallengeHash,
  incrementAttempts,
  updateChallenge,
  markConsumed,
  remove,
  removeActive
};
