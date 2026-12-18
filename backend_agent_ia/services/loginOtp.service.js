const flowUserRepository = require('../repositories/flowUser.repository');
const flowProfileRepository = require('../repositories/flowProfile.repository');
const verificationCodeRepository = require('../repositories/verificationCode.repository');
const loginAttemptRepository = require('../repositories/loginAttempt.repository');
const whatsappService = require('./whatsappService');
const emailService = require('./emailService');
const { AppError } = require('../utils/appError');
const {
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
} = require('../utils/otp.util');

function userThreshold() {
  return Number(process.env.LOGIN_MAX_FAILED_ATTEMPTS || 3);
}

function ipThreshold() {
  return Number(process.env.LOGIN_MAX_IP_FAILED_ATTEMPTS || 10);
}

function windowMs() {
  return Number(process.env.LOGIN_ATTEMPT_WINDOW_MINUTES || 15) * 60 * 1000;
}

function otpTtlMinutes() {
  return Number(process.env.LOGIN_OTP_TTL_MINUTES || 5);
}

function maxAttempts() {
  return Number(process.env.OTP_MAX_ATTEMPTS || 5);
}

function cooldownSeconds() {
  return Number(process.env.OTP_RESEND_COOLDOWN_SECONDS || 60);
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

function cleanPhone(value) {
  return typeof value === 'string' ? value.trim().replace(/[\s()-]/g, '') : '';
}

async function deliverCode(user, code) {
  const profile = await flowProfileRepository.findByUserId(user._id);
  const phone = cleanPhone(profile?.whatsappPhone || profile?.phone);
  let notice;

  if (phone) {
    const whatsapp = await whatsappService.sendOtpTemplate({ to: phone, code });
    if (whatsapp.success) {
      return { delivery: 'whatsapp' };
    }
    notice = whatsapp.skipped ? 'WHATSAPP_NOT_AVAILABLE' : 'WHATSAPP_DELIVERY_FAILED';
  } else {
    notice = 'WHATSAPP_NOT_AVAILABLE';
  }

  const email = await emailService.sendLoginOtpEmail(user.email, code);

  if (!email.success) {
    throw new AppError(
      'No se pudo enviar el código de verificación',
      503,
      'OTP_DELIVERY_FAILED'
    );
  }

  return { delivery: 'email', notice };
}

async function registerFailure({ email, ip }) {
  const user = await flowUserRepository.findByEmail(email);

  if (!isUsable(user)) {
    return { otpRequired: false };
  }

  const userAttempt = await loginAttemptRepository.increment(
    'user',
    String(user._id),
    windowMs()
  );
  const ipAttempt = ip
    ? await loginAttemptRepository.increment('ip', ip, windowMs())
    : null;

  const requireOtp =
    shouldRequireOtp(userAttempt.failedCount, userThreshold()) ||
    (ipAttempt && shouldRequireOtp(ipAttempt.failedCount, ipThreshold()));

  if (!requireOtp) {
    return { otpRequired: false };
  }

  const now = new Date();
  const challengeToken = generateChallengeToken();
  const challengeHash = hashChallenge(challengeToken);
  const existing = await verificationCodeRepository.findActive(user._id, 'login_otp', now);

  if (existing && !canResend(existing.lastSentAt, cooldownSeconds(), now)) {
    await verificationCodeRepository.updateChallenge(
      existing._id,
      challengeHash,
      existing.lastSentAt
    );
    await loginAttemptRepository.markOtpRequired('user', String(user._id));

    return {
      otpRequired: true,
      challengeToken,
      expiresAt: existing.expiresAt,
      delivery: existing.delivery || 'email',
      retryAfter: retryAfterSeconds(existing.lastSentAt, cooldownSeconds(), now),
      ...(existing.delivery === 'email' ? { notice: 'WHATSAPP_NOT_AVAILABLE' } : {})
    };
  }

  await verificationCodeRepository.invalidateActive(user._id, 'login_otp');

  const code = generateOtp();
  const codeHash = await hashOtp(code);
  const { delivery, notice } = await deliverCode(user, code);

  const record = await verificationCodeRepository.create({
    userId: user._id,
    email: user.email,
    purpose: 'login_otp',
    codeHash,
    expiresAt: minutesFromNow(otpTtlMinutes(), now),
    attempts: 0,
    maxAttempts: maxAttempts(),
    lastSentAt: now,
    challengeHash,
    delivery,
    ip: ip || null
  });

  await loginAttemptRepository.markOtpRequired('user', String(user._id));

  return {
    otpRequired: true,
    challengeToken,
    expiresAt: record.expiresAt,
    delivery,
    ...(notice ? { notice } : {})
  };
}

async function registerSuccess({ email, ip }) {
  const user = await flowUserRepository.findByEmail(email);

  if (!user) {
    return { reset: false };
  }

  await loginAttemptRepository.reset('user', String(user._id));
  if (ip) {
    await loginAttemptRepository.reset('ip', ip);
  }
  await verificationCodeRepository.removeActive(user._id, 'login_otp');

  return { reset: true };
}

async function verify({ challengeToken, code, ip }) {
  const challengeHash = hashChallenge(challengeToken);
  const record = await verificationCodeRepository.findByChallengeHash(challengeHash);

  if (!record || isExpired(record.expiresAt)) {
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

  const user = await flowUserRepository.findById(record.userId);

  if (!isUsable(user)) {
    await verificationCodeRepository.markConsumed(record._id);
    throw new AppError('La cuenta está desactivada', 403, 'ACCOUNT_DISABLED');
  }

  await verificationCodeRepository.markConsumed(record._id);
  await loginAttemptRepository.reset('user', String(user._id));
  if (ip) {
    await loginAttemptRepository.reset('ip', ip);
  }

  return { userId: String(user._id), role: user.role };
}

module.exports = { registerFailure, registerSuccess, verify };
