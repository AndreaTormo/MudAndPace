jest.mock('bcryptjs', () => ({
  hash: jest.fn(async () => 'new-password-hash')
}));
jest.mock('../repositories/flowUser.repository');
jest.mock('../repositories/flowToken.repository');
jest.mock('../repositories/verificationCode.repository');
jest.mock('./emailService');
jest.mock('../utils/otp.util', () => ({
  generateOtp: jest.fn(() => '654321'),
  hashOtp: jest.fn(async () => 'hashed-code'),
  compareOtp: jest.fn(async () => true),
  isExpired: jest.fn(() => false),
  maxAttemptsReached: jest.fn((attempts, max) => attempts >= max),
  minutesFromNow: jest.fn(() => new Date(Date.now() + 10 * 60 * 1000))
}));

const flowUserRepository = require('../repositories/flowUser.repository');
const flowTokenRepository = require('../repositories/flowToken.repository');
const verificationCodeRepository = require('../repositories/verificationCode.repository');
const emailService = require('./emailService');
const otp = require('../utils/otp.util');
const service = require('./passwordReset.service');

const activeUser = {
  _id: '507f1f77bcf86cd799439011',
  email: 'user@example.com',
  isActive: true,
  status: 'active',
  deleted_at: null
};

const activeRecord = {
  _id: 'code-id',
  codeHash: 'hashed-code',
  attempts: 0,
  maxAttempts: 5,
  expiresAt: new Date(Date.now() + 10 * 60 * 1000)
};

describe('passwordReset.service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    flowUserRepository.findByEmail.mockResolvedValue(activeUser);
    flowUserRepository.updatePassword.mockResolvedValue(activeUser);
    flowTokenRepository.deleteAllByUserId.mockResolvedValue({});
    verificationCodeRepository.invalidateActive.mockResolvedValue({});
    verificationCodeRepository.findActive.mockResolvedValue(activeRecord);
    verificationCodeRepository.create.mockResolvedValue(activeRecord);
    verificationCodeRepository.incrementAttempts.mockResolvedValue({
      attempts: 1,
      maxAttempts: 5
    });
    verificationCodeRepository.markConsumed.mockResolvedValue({});
    verificationCodeRepository.remove.mockResolvedValue({});
    emailService.sendPasswordResetOtp.mockResolvedValue({ success: true });
    otp.compareOtp.mockResolvedValue(true);
    otp.isExpired.mockReturnValue(false);
    otp.maxAttemptsReached.mockImplementation((attempts, max) => attempts >= max);
  });

  test('responde siempre igual para un email inexistente y no genera OTP', async () => {
    flowUserRepository.findByEmail.mockResolvedValue(null);

    const result = await service.requestReset('unknown@example.com');

    expect(result.message).toMatch(/Si el correo existe/);
    expect(verificationCodeRepository.create).not.toHaveBeenCalled();
    expect(emailService.sendPasswordResetOtp).not.toHaveBeenCalled();
    expect(otp.hashOtp).toHaveBeenCalled();
  });

  test('genera OTP, lo guarda hasheado y envía el correo', async () => {
    const result = await service.requestReset(activeUser.email);

    expect(result.message).toMatch(/Si el correo existe/);
    expect(verificationCodeRepository.invalidateActive).toHaveBeenCalledWith(
      activeUser._id,
      'password_reset'
    );
    expect(verificationCodeRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        purpose: 'password_reset',
        codeHash: 'hashed-code',
        attempts: 0
      })
    );
    expect(emailService.sendPasswordResetOtp).toHaveBeenCalledWith(
      activeUser.email,
      '654321'
    );
  });

  test('rechaza el reset si el usuario no existe', async () => {
    flowUserRepository.findByEmail.mockResolvedValue(null);

    await expect(
      service.resetPassword('unknown@example.com', '123456', 'NewPass1')
    ).rejects.toMatchObject({ code: 'INVALID_OR_EXPIRED_CODE' });
  });

  test('rechaza el reset si no hay OTP activo o está caducado', async () => {
    verificationCodeRepository.findActive.mockResolvedValue(null);

    await expect(
      service.resetPassword(activeUser.email, '123456', 'NewPass1')
    ).rejects.toMatchObject({ code: 'INVALID_OR_EXPIRED_CODE' });

    verificationCodeRepository.findActive.mockResolvedValue(activeRecord);
    otp.isExpired.mockReturnValue(true);

    await expect(
      service.resetPassword(activeUser.email, '123456', 'NewPass1')
    ).rejects.toMatchObject({ code: 'INVALID_OR_EXPIRED_CODE' });
  });

  test('rechaza y consume el OTP al superar el máximo de intentos', async () => {
    verificationCodeRepository.findActive.mockResolvedValue({
      ...activeRecord,
      attempts: 5
    });

    await expect(
      service.resetPassword(activeUser.email, '123456', 'NewPass1')
    ).rejects.toMatchObject({ code: 'INVALID_OR_EXPIRED_CODE' });
    expect(verificationCodeRepository.markConsumed).toHaveBeenCalledWith('code-id');
  });

  test('incrementa intentos con un código incorrecto', async () => {
    otp.compareOtp.mockResolvedValue(false);

    await expect(
      service.resetPassword(activeUser.email, '000000', 'NewPass1')
    ).rejects.toMatchObject({ code: 'INVALID_OR_EXPIRED_CODE' });
    expect(verificationCodeRepository.incrementAttempts).toHaveBeenCalledWith('code-id');
    expect(flowUserRepository.updatePassword).not.toHaveBeenCalled();
  });

  test('actualiza la contraseña, invalida sesiones y borra el OTP', async () => {
    const result = await service.resetPassword(activeUser.email, '123456', 'NewPass1');

    expect(result.message).toMatch(/Contraseña actualizada/);
    expect(flowUserRepository.updatePassword).toHaveBeenCalledWith(
      activeUser._id,
      'new-password-hash'
    );
    expect(flowTokenRepository.deleteAllByUserId).toHaveBeenCalledWith(activeUser._id);
    expect(verificationCodeRepository.remove).toHaveBeenCalledWith('code-id');
  });
});
