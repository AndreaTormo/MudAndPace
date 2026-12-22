const bcrypt = require('bcryptjs');
const flowUserRepository = require('../repositories/flowUser.repository');
const flowTokenRepository = require('../repositories/flowToken.repository');
const verificationCodeRepository = require('../repositories/verificationCode.repository');
const emailService = require('./emailService');
const { AppError } = require('../utils/appError');
const {
  generateOtp,
  hashOtp,
  compareOtp,
  isExpired,
  maxAttemptsReached,
  minutesFromNow
} = require('../utils/otp.util');

const PASSWORD_BCRYPT_ROUNDS = 12;
const GENERIC_MESSAGE = 'Si el correo existe, recibirás un código para restablecer la contraseña.';

function ttlMinutes() {
  return Number(process.env.PASSWORD_RESET_OTP_TTL_MINUTES || 10);
}

function maxAttempts() {
  return Number(process.env.OTP_MAX_ATTEMPTS || 5);
}

function invalidCodeError() {
  return new AppError(
    'El código no es válido o ha caducado',
    400,
    'INVALID_OR_EXPIRED_CODE'
  );
}

function isUsable(user) {
  return user && user.isActive && !user.deleted_at && user.status !== 'blocked';
}

async function requestReset(email) {
  const user = await flowUserRepository.findByEmail(email);

  if (!isUsable(user)) {
    await hashOtp(generateOtp());
    return { message: GENERIC_MESSAGE };
  }

  await verificationCodeRepository.invalidateActive(user._id, 'password_reset');

  const code = generateOtp();
  const codeHash = await hashOtp(code);
  const now = new Date();

  await verificationCodeRepository.create({
    userId: user._id,
    email: user.email,
    purpose: 'password_reset',
    codeHash,
    expiresAt: minutesFromNow(ttlMinutes(), now),
    attempts: 0,
    maxAttempts: maxAttempts(),
    lastSentAt: now
  });

  void emailService
    .sendPasswordResetOtp(user.email, code)
    .catch((error) => console.error('No se pudo enviar el OTP de reset:', error.message));

  return { message: GENERIC_MESSAGE };
}

async function resetPassword(email, code, password) {
  const user = await flowUserRepository.findByEmail(email, { withPassword: true });

  if (!isUsable(user)) {
    await hashOtp(generateOtp());
    throw invalidCodeError();
  }

  const record = await verificationCodeRepository.findActive(user._id, 'password_reset');

  if (!record || isExpired(record.expiresAt)) {
    await hashOtp(generateOtp());
    throw invalidCodeError();
  }

  if (maxAttemptsReached(record.attempts, record.maxAttempts)) {
    await verificationCodeRepository.markConsumed(record._id);
    throw invalidCodeError();
  }

  const valid = await compareOtp(code, record.codeHash);

  if (!valid) {
    const updated = await verificationCodeRepository.incrementAttempts(record._id);
    if (maxAttemptsReached(updated.attempts, updated.maxAttempts)) {
      await verificationCodeRepository.markConsumed(record._id);
    }
    throw invalidCodeError();
  }

  const passwordHash = await bcrypt.hash(password, PASSWORD_BCRYPT_ROUNDS);

  await flowUserRepository.updatePassword(user._id, passwordHash);
  await flowTokenRepository.deleteAllByUserId(user._id);
  await verificationCodeRepository.remove(record._id);

  return { message: 'Contraseña actualizada correctamente.' };
}

module.exports = { requestReset, resetPassword, GENERIC_MESSAGE };
