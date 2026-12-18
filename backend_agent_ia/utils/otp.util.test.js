const {
  generateOtp,
  hashOtp,
  compareOtp,
  isExpired,
  canResend,
  retryAfterSeconds,
  maxAttemptsReached,
  shouldRequireOtp
} = require('./otp.util');

describe('otp.util', () => {
  test('generateOtp devuelve siempre 6 dígitos', () => {
    for (let index = 0; index < 50; index += 1) {
      expect(generateOtp()).toMatch(/^\d{6}$/);
    }
  });

  test('hashOtp y compareOtp validan el código sin guardarlo en claro', async () => {
    const hash = await hashOtp('123456');

    expect(hash).not.toBe('123456');
    await expect(compareOtp('123456', hash)).resolves.toBe(true);
    await expect(compareOtp('654321', hash)).resolves.toBe(false);
  });

  test('isExpired respeta la fecha de caducidad', () => {
    const now = new Date('2026-01-01T12:00:00.000Z');

    expect(isExpired(new Date('2026-01-01T11:59:59.000Z'), now)).toBe(true);
    expect(isExpired(new Date('2026-01-01T12:00:00.000Z'), now)).toBe(true);
    expect(isExpired(new Date('2026-01-01T12:00:01.000Z'), now)).toBe(false);
    expect(isExpired(null, now)).toBe(true);
  });

  test('canResend aplica el cooldown de reenvío', () => {
    const now = new Date('2026-01-01T12:00:00.000Z');

    expect(canResend(null, 60, now)).toBe(true);
    expect(canResend(new Date('2026-01-01T11:59:30.000Z'), 60, now)).toBe(false);
    expect(canResend(new Date('2026-01-01T11:58:59.000Z'), 60, now)).toBe(true);
    expect(retryAfterSeconds(new Date('2026-01-01T11:59:30.000Z'), 60, now)).toBe(30);
  });

  test('los umbrales de intentos y de OTP son inclusivos', () => {
    expect(shouldRequireOtp(2, 3)).toBe(false);
    expect(shouldRequireOtp(3, 3)).toBe(true);
    expect(maxAttemptsReached(4, 5)).toBe(false);
    expect(maxAttemptsReached(5, 5)).toBe(true);
  });
});
