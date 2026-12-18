jest.mock('../repositories/flowUser.repository');
jest.mock('../repositories/flowProfile.repository');
jest.mock('../repositories/verificationCode.repository');
jest.mock('../repositories/loginAttempt.repository');
jest.mock('./whatsappService');
jest.mock('./emailService');
jest.mock('../utils/otp.util', () => ({
  generateOtp: jest.fn(() => '123456'),
  hashOtp: jest.fn(async () => 'hashed-code'),
  compareOtp: jest.fn(async () => true),
  isExpired: jest.fn(() => false),
  canResend: jest.fn(() => true),
  retryAfterSeconds: jest.fn(() => 0),
  maxAttemptsReached: jest.fn((attempts, max) => attempts >= max),
  shouldRequireOtp: jest.fn((count, threshold) => count >= threshold),
  minutesFromNow: jest.fn(() => new Date(Date.now() + 5 * 60 * 1000)),
  generateChallengeToken: jest.fn(() => 'a'.repeat(64)),
  hashChallenge: jest.fn(() => 'challenge-hash')
}));

const flowUserRepository = require('../repositories/flowUser.repository');
const flowProfileRepository = require('../repositories/flowProfile.repository');
const verificationCodeRepository = require('../repositories/verificationCode.repository');
const loginAttemptRepository = require('../repositories/loginAttempt.repository');
const whatsappService = require('./whatsappService');
const emailService = require('./emailService');
const otp = require('../utils/otp.util');
const service = require('./loginOtp.service');

const activeUser = {
  _id: '507f1f77bcf86cd799439011',
  email: 'user@example.com',
  role: 'USER',
  isActive: true,
  status: 'active',
  deleted_at: null
};

describe('loginOtp.service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    flowUserRepository.findByEmail.mockResolvedValue(activeUser);
    flowUserRepository.findById.mockResolvedValue(activeUser);
    flowProfileRepository.findByUserId.mockResolvedValue({ whatsappPhone: '+34600111222' });
    loginAttemptRepository.increment.mockImplementation(async (scope) => ({
      failedCount: scope === 'user' ? 3 : 3
    }));
    loginAttemptRepository.get.mockResolvedValue({ failedCount: 3 });
    loginAttemptRepository.reset.mockResolvedValue({});
    loginAttemptRepository.markOtpRequired.mockResolvedValue({});
    verificationCodeRepository.findActive.mockResolvedValue(null);
    verificationCodeRepository.findByChallengeHash.mockResolvedValue(null);
    verificationCodeRepository.invalidateActive.mockResolvedValue({});
    verificationCodeRepository.updateChallenge.mockResolvedValue({});
    verificationCodeRepository.markConsumed.mockResolvedValue({});
    verificationCodeRepository.removeActive.mockResolvedValue({});
    verificationCodeRepository.incrementAttempts.mockImplementation(async () => ({
      attempts: 2,
      maxAttempts: 5
    }));
    verificationCodeRepository.create.mockResolvedValue({
      _id: 'code-id',
      expiresAt: new Date(Date.now() + 5 * 60 * 1000)
    });
    whatsappService.sendOtpTemplate.mockResolvedValue({ success: true });
    emailService.sendLoginOtpEmail.mockResolvedValue({ success: true });
    otp.compareOtp.mockResolvedValue(true);
    otp.canResend.mockReturnValue(true);
    otp.isExpired.mockReturnValue(false);
    otp.maxAttemptsReached.mockImplementation((attempts, max) => attempts >= max);
  });

  test('no exige OTP para un email desconocido', async () => {
    flowUserRepository.findByEmail.mockResolvedValue(null);

    const result = await service.registerFailure({ email: 'unknown@example.com', ip: '1.2.3.4' });

    expect(result.otpRequired).toBe(false);
    expect(loginAttemptRepository.increment).not.toHaveBeenCalled();
  });

  test('no exige OTP antes del tercer fallo', async () => {
    loginAttemptRepository.increment.mockResolvedValue({ failedCount: 2 });

    const result = await service.registerFailure({ email: activeUser.email, ip: '1.2.3.4' });

    expect(result.otpRequired).toBe(false);
    expect(verificationCodeRepository.create).not.toHaveBeenCalled();
  });

  test('genera OTP y lo envía por WhatsApp al tercer fallo', async () => {
    const result = await service.registerFailure({ email: activeUser.email, ip: '1.2.3.4' });

    expect(result.otpRequired).toBe(true);
    expect(result.delivery).toBe('whatsapp');
    expect(result.challengeToken).toHaveLength(64);
    expect(verificationCodeRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        purpose: 'login_otp',
        codeHash: 'hashed-code',
        challengeHash: 'challenge-hash',
        attempts: 0
      })
    );
    expect(whatsappService.sendOtpTemplate).toHaveBeenCalledWith({
      to: '+34600111222',
      code: '123456'
    });
    expect(loginAttemptRepository.markOtpRequired).toHaveBeenCalledWith(
      'user',
      activeUser._id
    );
  });

  test('usa el correo como alternativa si no hay WhatsApp', async () => {
    flowProfileRepository.findByUserId.mockResolvedValue({ phone: '', whatsappPhone: '' });

    const result = await service.registerFailure({ email: activeUser.email, ip: '1.2.3.4' });

    expect(result.delivery).toBe('email');
    expect(result.notice).toBe('WHATSAPP_NOT_AVAILABLE');
    expect(emailService.sendLoginOtpEmail).toHaveBeenCalledWith(activeUser.email, '123456');
  });

  test('respeta el cooldown de reenvío reutilizando el OTP activo', async () => {
    verificationCodeRepository.findActive.mockResolvedValue({
      _id: 'existing-code',
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      lastSentAt: new Date(),
      delivery: 'email'
    });
    otp.canResend.mockReturnValue(false);
    otp.retryAfterSeconds.mockReturnValue(42);

    const result = await service.registerFailure({ email: activeUser.email, ip: '1.2.3.4' });

    expect(result.otpRequired).toBe(true);
    expect(result.retryAfter).toBe(42);
    expect(verificationCodeRepository.updateChallenge).toHaveBeenCalledWith(
      'existing-code',
      'challenge-hash',
      expect.any(Date)
    );
    expect(verificationCodeRepository.create).not.toHaveBeenCalled();
  });

  test('bloquea la verificación al superar el máximo de intentos', async () => {
    verificationCodeRepository.findByChallengeHash.mockResolvedValue({
      _id: 'code-id',
      attempts: 5,
      maxAttempts: 5,
      expiresAt: new Date(Date.now() + 60 * 1000)
    });

    await expect(
      service.verify({ challengeToken: 'a'.repeat(64), code: '123456' })
    ).rejects.toMatchObject({ code: 'INVALID_OR_EXPIRED_CODE' });
    expect(verificationCodeRepository.markConsumed).toHaveBeenCalledWith('code-id');
  });

  test('incrementa intentos con un código incorrecto', async () => {
    verificationCodeRepository.findByChallengeHash.mockResolvedValue({
      _id: 'code-id',
      attempts: 0,
      maxAttempts: 5,
      codeHash: 'hash',
      expiresAt: new Date(Date.now() + 60 * 1000)
    });
    otp.compareOtp.mockResolvedValue(false);

    await expect(
      service.verify({ challengeToken: 'a'.repeat(64), code: '000000' })
    ).rejects.toMatchObject({ code: 'INVALID_OR_EXPIRED_CODE' });
    expect(verificationCodeRepository.incrementAttempts).toHaveBeenCalledWith('code-id');
  });

  test('completa el login y resetea contadores con un código válido', async () => {
    verificationCodeRepository.findByChallengeHash.mockResolvedValue({
      _id: 'code-id',
      userId: activeUser._id,
      attempts: 0,
      maxAttempts: 5,
      codeHash: 'hash',
      expiresAt: new Date(Date.now() + 60 * 1000)
    });

    const result = await service.verify({
      challengeToken: 'a'.repeat(64),
      code: '123456',
      ip: '1.2.3.4'
    });

    expect(result).toEqual({ userId: activeUser._id, role: 'USER' });
    expect(verificationCodeRepository.markConsumed).toHaveBeenCalledWith('code-id');
    expect(loginAttemptRepository.reset).toHaveBeenCalledWith('user', activeUser._id);
    expect(loginAttemptRepository.reset).toHaveBeenCalledWith('ip', '1.2.3.4');
  });
});
