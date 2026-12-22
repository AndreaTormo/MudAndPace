jest.mock('../repositories/user.repository', () => ({
  findById: jest.fn(),
  findByEmail: jest.fn()
}));
jest.mock('../utils/passwrd', () => ({
  comparePassword: jest.fn()
}));
jest.mock('../repositories/profile.repository', () => ({
  findByUserId: jest.fn()
}));
jest.mock('../repositories/access.token.repository', () => ({
  create: jest.fn(),
  findByJti: jest.fn(),
  deleteByJti: jest.fn(),
  deleteByFamily: jest.fn(),
  deleteByFamilyExcept: jest.fn()
}));
jest.mock('../repositories/refresh.token.repository', () => ({
  create: jest.fn(),
  findByJti: jest.fn(),
  rotateByJti: jest.fn(),
  revokeFamily: jest.fn(),
  extendFamilyExpiry: jest.fn(),
  deleteByJti: jest.fn(),
  deleteByFamily: jest.fn()
}));
jest.mock('../services/agentInternal.service', () => ({
  registerLoginSuccess: jest.fn(),
  registerLoginFailure: jest.fn()
}));
jest.mock('../utils/jwt', () => ({
  signAccessToken: jest.fn(),
  signRefreshToken: jest.fn(),
  verifyAccessTokenAllowExpired: jest.fn(),
  verifyRefreshToken: jest.fn(),
  verifyRefreshTokenAllowExpired: jest.fn(),
  hashToken: jest.fn((token) => `hash:${token}`),
  normalizeRole: jest.fn((role) => role)
}));
jest.mock('../utils/publicUser', () => ({
  toPublicUser: jest.fn((user) => ({ id: String(user._id), role: user.role }))
}));

const userRepository = require('../repositories/user.repository');
const profileRepository = require('../repositories/profile.repository');
const accessTokenRepository = require('../repositories/access.token.repository');
const refreshTokenRepository = require('../repositories/refresh.token.repository');
const jwt = require('../utils/jwt');
const { comparePassword } = require('../utils/passwrd');
const authService = require('./auth.service');

const USER_ID = '665a1b2c3d4e5f60718293f5';

describe('AuthService login', () => {
  const activeUser = {
    _id: USER_ID,
    email: 'user@example.com',
    passwordHash: 'stored-hash',
    role: 'USER',
    tokenVersion: 0,
    isActive: true,
    status: 'active',
    deleted_at: null
  };

  beforeEach(() => {
    jest.clearAllMocks();
    comparePassword.mockResolvedValue(false);
    profileRepository.findByUserId.mockResolvedValue(null);
  });

  it('devuelve el mismo 401 y compara con hash ficticio si el correo no existe', async () => {
    userRepository.findByEmail.mockResolvedValue(null);

    await expect(
      authService.login({ email: 'missing@example.com', password: 'Password1' }, {})
    ).rejects.toMatchObject({
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'Email o contraseña incorrectos'
    });

    expect(comparePassword).toHaveBeenCalledWith('Password1', null);
  });

  it('devuelve el mismo 401 cuando la contraseña es incorrecta', async () => {
    userRepository.findByEmail.mockResolvedValue(activeUser);

    await expect(
      authService.login({ email: activeUser.email, password: 'WrongPass1' }, {})
    ).rejects.toMatchObject({
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'Email o contraseña incorrectos'
    });

    expect(comparePassword).toHaveBeenCalledWith('WrongPass1', 'stored-hash');
  });

  it('devuelve el mismo 401 para cuentas desactivadas con contraseña correcta', async () => {
    userRepository.findByEmail.mockResolvedValue({ ...activeUser, isActive: false });
    comparePassword.mockResolvedValue(true);

    await expect(
      authService.login({ email: activeUser.email, password: 'Password1' }, {})
    ).rejects.toMatchObject({
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'Email o contraseña incorrectos'
    });
  });
});

describe('AuthService refresh token rotation', () => {
  const user = {
    _id: USER_ID,
    role: 'USER',
    tokenVersion: 0,
    isActive: true,
    status: 'active'
  };
  const oldRefreshSession = () => ({
    userId: USER_ID,
    jti: 'old-jti',
    familyId: 'session-family',
    expiresAt: new Date(Date.now() + 60_000),
    revokedAt: null
  });

  beforeEach(() => {
    jest.clearAllMocks();
    userRepository.findById.mockResolvedValue(user);
    profileRepository.findByUserId.mockResolvedValue(null);
    jwt.verifyRefreshToken.mockReturnValue({ sub: USER_ID, jti: 'old-jti', ver: 0 });
    jwt.verifyRefreshTokenAllowExpired.mockReturnValue({ sub: USER_ID, jti: 'old-jti' });
    jwt.verifyAccessTokenAllowExpired.mockReturnValue({ sub: USER_ID, jti: 'access-jti' });
    jwt.signRefreshToken.mockReturnValue({
      token: 'new-refresh-token',
      jti: 'new-jti',
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    });
    jwt.signAccessToken.mockReturnValue({
      token: 'new-access-token',
      jti: 'new-access-jti',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString()
    });
    accessTokenRepository.create.mockResolvedValue({});
    accessTokenRepository.deleteByFamily.mockResolvedValue({ deletedCount: 1 });
    accessTokenRepository.deleteByFamilyExcept.mockResolvedValue({ deletedCount: 1 });
    accessTokenRepository.deleteByJti.mockResolvedValue({ deletedCount: 1 });
    refreshTokenRepository.create.mockResolvedValue({});
    refreshTokenRepository.revokeFamily.mockResolvedValue({ modifiedCount: 1 });
    refreshTokenRepository.extendFamilyExpiry.mockResolvedValue({ modifiedCount: 1 });
    refreshTokenRepository.deleteByFamily.mockResolvedValue({ deletedCount: 1 });
    refreshTokenRepository.deleteByJti.mockResolvedValue({ deletedCount: 1 });
  });

  it('rotates a valid refresh token and stores only its hash', async () => {
    refreshTokenRepository.findByJti.mockResolvedValue(oldRefreshSession());
    refreshTokenRepository.rotateByJti.mockResolvedValue({ ...oldRefreshSession(), revokedAt: new Date() });

    const result = await authService.refresh('old-refresh-token', {}, 'USER');

    expect(result.refreshToken).toBe('new-refresh-token');
    expect(refreshTokenRepository.rotateByJti).toHaveBeenCalledWith('old-jti', 'new-jti');
    expect(refreshTokenRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        jti: 'new-jti',
        tokenHash: 'hash:new-refresh-token',
        familyId: 'session-family'
      })
    );
    expect(refreshTokenRepository.extendFamilyExpiry).toHaveBeenCalledWith(
      'session-family',
      expect.any(Date)
    );
    expect(accessTokenRepository.deleteByFamilyExcept).toHaveBeenCalledWith(
      'session-family',
      'new-access-jti'
    );
    expect(refreshTokenRepository.revokeFamily).not.toHaveBeenCalled();
  });

  it('revokes the family and logs when a rotated token is reused', async () => {
    const revokedSession = { ...oldRefreshSession(), revokedAt: new Date() };
    refreshTokenRepository.findByJti.mockResolvedValue(revokedSession);
    jwt.verifyRefreshTokenAllowExpired.mockReturnValue({
      sub: USER_ID,
      jti: 'old-jti',
      exp: Math.floor(Date.now() / 1000) - 60
    });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(authService.refresh('old-refresh-token', {}, 'USER')).rejects.toMatchObject({
      code: 'REFRESH_TOKEN_REUSED',
      statusCode: 401
    });

    expect(refreshTokenRepository.revokeFamily).toHaveBeenCalledWith('session-family');
    expect(accessTokenRepository.deleteByFamily).toHaveBeenCalledWith('session-family');
    expect(warn).toHaveBeenCalledWith(
      'Refresh token reuse detected',
      expect.objectContaining({ familyId: 'session-family', tokenId: 'old-jti' })
    );
    warn.mockRestore();
  });

  it('logs out and removes the entire session family', async () => {
    accessTokenRepository.findByJti.mockResolvedValue({
      userId: USER_ID,
      jti: 'access-jti',
      familyId: 'session-family'
    });
    refreshTokenRepository.findByJti.mockResolvedValue(oldRefreshSession());

    const result = await authService.logout({
      accessToken: 'access-token',
      refreshToken: 'refresh-token'
    });

    expect(result.message).toBe('Sesión cerrada correctamente');
    expect(accessTokenRepository.deleteByFamily).toHaveBeenCalledWith('session-family');
    expect(refreshTokenRepository.deleteByFamily).toHaveBeenCalledWith('session-family');
  });
});
