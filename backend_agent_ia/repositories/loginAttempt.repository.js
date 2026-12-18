const LoginAttempt = require('../models/loginAttempt.model');

async function increment(scope, key, windowMs, now = new Date()) {
  const expiresAt = new Date(now.getTime() + windowMs);
  const existing = await LoginAttempt.findOne({ scope, key });

  if (!existing || new Date(existing.expiresAt).getTime() <= now.getTime()) {
    return LoginAttempt.findOneAndUpdate(
      { scope, key },
      { $set: { failedCount: 1, lastFailedAt: now, expiresAt, otpRequired: false } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
  }

  return LoginAttempt.findOneAndUpdate(
    { scope, key },
    { $inc: { failedCount: 1 }, $set: { lastFailedAt: now, expiresAt } },
    { new: true }
  );
}

function get(scope, key, now = new Date()) {
  return LoginAttempt.findOne({ scope, key, expiresAt: { $gt: now } });
}

function reset(scope, key) {
  return LoginAttempt.deleteOne({ scope, key });
}

function markOtpRequired(scope, key) {
  return LoginAttempt.updateOne({ scope, key }, { $set: { otpRequired: true } });
}

module.exports = { increment, get, reset, markOtpRequired };
