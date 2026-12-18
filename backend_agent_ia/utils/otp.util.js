const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const OTP_LENGTH = 6;
const OTP_BCRYPT_ROUNDS = 10;
const CHALLENGE_BYTES = 32;

function generateOtp() {
  return String(crypto.randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0');
}

function hashOtp(code) {
  return bcrypt.hash(String(code), OTP_BCRYPT_ROUNDS);
}

function compareOtp(code, hash) {
  return bcrypt.compare(String(code), String(hash || ''));
}

function isExpired(expiresAt, now = new Date()) {
  if (!expiresAt) return true;
  return new Date(expiresAt).getTime() <= now.getTime();
}

function canResend(lastSentAt, cooldownSeconds, now = new Date()) {
  if (!lastSentAt) return true;
  const elapsed = now.getTime() - new Date(lastSentAt).getTime();
  return elapsed >= Number(cooldownSeconds) * 1000;
}

function retryAfterSeconds(lastSentAt, cooldownSeconds, now = new Date()) {
  if (!lastSentAt) return 0;
  const elapsed = Math.floor((now.getTime() - new Date(lastSentAt).getTime()) / 1000);
  return Math.max(0, Number(cooldownSeconds) - elapsed);
}

function maxAttemptsReached(attempts, maxAttempts) {
  return Number(attempts || 0) >= Number(maxAttempts || 0);
}

function shouldRequireOtp(failedCount, threshold) {
  return Number(failedCount || 0) >= Number(threshold || 0);
}

function minutesFromNow(minutes, now = new Date()) {
  return new Date(now.getTime() + Number(minutes) * 60 * 1000);
}

function generateChallengeToken() {
  return crypto.randomBytes(CHALLENGE_BYTES).toString('hex');
}

function hashChallenge(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

module.exports = {
  OTP_LENGTH,
  generateOtp,
  hashOtp,
  compareOtp,
  isExpired,
  canResend,
  retryAfterSeconds,
  maxAttemptsReached,
  shouldRequireOtp,
  minutesFromNow,
  generateChallengeToken,
  hashChallenge
};
