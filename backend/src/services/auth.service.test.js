process.env.JWT_SECRET = 'test-secret';

jest.mock('../repositories/user.repository', () => ({
  findByEmail: jest.fn(),
  findById: jest.fn()
}));

jest.mock('../repositories/profile.repository', () => ({
  findByUserId: jest.fn()
}));

jest.mock('../repositories/access.token.repository', () => ({
  create: jest.fn(),
  findActiveByJti: jest.fn(),
  findByJti: jest.fn(),
  deleteByJti: jest.fn(),
  deleteByFamily: jest.fn(),
  deleteAllByUserId: jest.fn()
}));

jest.mock('../repositories/refresh.token.repository', () => ({
  create: jest.fn(),
  findActiveByJti: jest.fn(),
  findByJti: jest.fn(),
  deleteByJti: jest.fn(),
  deleteByFamily: jest.fn(),
  deleteAllByUserId: jest.fn()
}));

jest.mock('../utils/passwrd', () => ({
  comparePassword: jest.fn()
}));

const userRepository = require('../repositories/user.repository');
const profileRepository = require('../repositories/profile.repository');
const accessTokenRepository = require('../repositories/access.token.repository');
const refreshTokenRepository = require('../repositories/refresh.token.repository');
const { comparePassword } = require('../utils/passwrd');
const { hashToken, signAccessToken, signRefreshToken } = require('../utils/jwt');
const authService = require('./auth.service');

const ADMIN_ID = '665a1b2c3d4e5f6071829301';
const USER_ID = '665a1b2c3d4e5f6071829302';

function userDoc(id = USER_ID, role = 'USER') {
  return {
    _id: id,
    name: 'Test User',
    email: role === 'ADMIN' ? 'admin@test.com' : 'user@test.com',
    passwordHash: 'hash',
    role,
    isActive: true,
    status: 'active',
    emailVerified: true,
    tokenVersion: 0
  };
}

describe('AuthService con colecciones separadas', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    comparePassword.mockResolvedValue(true);
    profileRepository.findByUserId.mockResolvedValue(null);
    accessTokenRepository.create.mockImplementation(async (data) => data);
    refreshTokenRepository.create.mockImplementation(async (data) => data);
    accessTokenRepository.deleteByFamily.mockResolvedValue({ deletedCount: 0 });
    refreshTokenRepository.deleteByFamily.mockResolvedValue({ deletedCount: 0 });
    accessTokenRepository.deleteByJti.mockResolvedValue({ deletedCount: 1 });
    refreshTokenRepository.deleteByJti.mockResolvedValue({ deletedCount: 1 });
    accessTokenRepository.deleteAllByUserId.mockResolvedValue({ deletedCount: 0 });
    refreshTokenRepository.deleteAllByUserId.mockResolvedValue({ deletedCount: 0 });
  });

  test('login de ADMIN crea solo refresh token y no expone el token en la respuesta', async () => {
    userRepository.findByEmail.mockResolvedValue(userDoc(ADMIN_ID, 'ADMIN'));

    const result = await authService.login({ email: 'admin@test.com', password: 'Secret123' });

    expect(accessTokenRepository.create).not.toHaveBeenCalled();
    expect(refreshTokenRepository.create).toHaveBeenCalledTimes(1);
    expect(refreshTokenRepository.create.mock.calls[0][0]).toMatchObject({
      userId: ADMIN_ID,
      tokenHash: hashToken(result.refreshToken)
    });
    expect(result.role).toBe('ADMIN');
    expect(result.user.canManage).toBe(true);
    expect(result).not.toHaveProperty('token');
  });

  test('login genérico de USER crea access y refresh token', async () => {
    userRepository.findByEmail.mockResolvedValue(userDoc(USER_ID, 'USER'));

    const result = await authService.login({ email: 'user@test.com', password: 'Secret123' });

    expect(accessTokenRepository.create).toHaveBeenCalledTimes(1);
    expect(refreshTokenRepository.create).toHaveBeenCalledTimes(1);
    expect(accessTokenRepository.create.mock.calls[0][0].tokenHash).toBe(
      hashToken(result.accessToken)
    );
    expect(refreshTokenRepository.create.mock.calls[0][0].tokenHash).toBe(
      hashToken(result.refreshToken)
    );
    expect(result.role).toBe('USER');
    expect(result.user.canManage).toBe(false);
    expect(result).not.toHaveProperty('token');
  });

  test('login de USER crea un hash por colección', async () => {
    userRepository.findByEmail.mockResolvedValue(userDoc(USER_ID, 'USER'));

    const result = await authService.loginUser({ email: 'user@test.com', password: 'Secret123' });

    expect(accessTokenRepository.create).toHaveBeenCalledTimes(1);
    expect(refreshTokenRepository.create).toHaveBeenCalledTimes(1);
    expect(accessTokenRepository.create.mock.calls[0][0].tokenHash).toBe(
      hashToken(result.accessToken)
    );
    expect(refreshTokenRepository.create.mock.calls[0][0].tokenHash).toBe(
      hashToken(result.refreshToken)
    );
    expect(accessTokenRepository.create.mock.calls[0][0].familyId).toBe(
      refreshTokenRepository.create.mock.calls[0][0].familyId
    );
  });

  test('refresh emite solo access nuevo y conserva el refresh fijo de 7 días', async () => {
    userRepository.findByEmail.mockResolvedValue(userDoc(USER_ID, 'USER'));
    userRepository.findById.mockResolvedValue(userDoc(USER_ID, 'USER'));

    const login = await authService.loginUser({ email: 'user@test.com', password: 'Secret123' });
    const oldFamilyId = refreshTokenRepository.create.mock.calls[0][0].familyId;

    refreshTokenRepository.findActiveByJti.mockResolvedValue({
      userId: USER_ID,
      familyId: oldFamilyId,
      jti: 'old-refresh-jti',
      expiresAt: login.refreshExpiresAt
    });

    const result = await authService.refresh(login.refreshToken, {}, 'USER');

    expect(refreshTokenRepository.findActiveByJti).toHaveBeenCalledWith(
      expect.any(String),
      hashToken(login.refreshToken)
    );
    expect(accessTokenRepository.deleteByFamily).toHaveBeenCalledWith(oldFamilyId);
    expect(refreshTokenRepository.deleteByFamily).not.toHaveBeenCalled();
    expect(accessTokenRepository.create).toHaveBeenCalledTimes(2);
    expect(refreshTokenRepository.create).toHaveBeenCalledTimes(1);
    expect(result.refreshExpiresAt).toBe(login.refreshExpiresAt);
    expect(result).not.toHaveProperty('refreshToken');
    expect(result.user.canManage).toBe(false);
  });

  test('logout borra los documentos de ambas colecciones desde las cookies', async () => {
    const user = userDoc(USER_ID, 'USER');
    const access = signAccessToken(user);
    const refresh = signRefreshToken(user);

    accessTokenRepository.findByJti.mockResolvedValue({
      userId: USER_ID,
      jti: access.jti,
      familyId: 'family-1'
    });
    refreshTokenRepository.findByJti.mockResolvedValue({
      userId: USER_ID,
      jti: refresh.jti,
      familyId: 'family-1'
    });

    await authService.logout({ accessToken: access.token, refreshToken: refresh.token });

    expect(accessTokenRepository.findByJti).toHaveBeenCalledWith(access.jti, hashToken(access.token));
    expect(refreshTokenRepository.findByJti).toHaveBeenCalledWith(refresh.jti, hashToken(refresh.token));
    expect(accessTokenRepository.deleteByJti).toHaveBeenCalledWith(access.jti);
    expect(refreshTokenRepository.deleteByJti).toHaveBeenCalledWith(refresh.jti);
    expect(accessTokenRepository.deleteByFamily).toHaveBeenCalledWith('family-1');
    expect(refreshTokenRepository.deleteByFamily).toHaveBeenCalledWith('family-1');
    expect(accessTokenRepository.deleteAllByUserId).not.toHaveBeenCalled();
  });

  test('logout con refresh caducado borra la sesión', async () => {
    const refresh = signRefreshToken(userDoc(USER_ID, 'USER'));

    refreshTokenRepository.findByJti.mockResolvedValue({
      userId: USER_ID,
      jti: refresh.jti,
      familyId: 'family-expired'
    });

    await authService.logout({ refreshToken: refresh.token });

    expect(refreshTokenRepository.findActiveByJti).not.toHaveBeenCalled();
    expect(refreshTokenRepository.findByJti).toHaveBeenCalledWith(refresh.jti, hashToken(refresh.token));
    expect(refreshTokenRepository.deleteByFamily).toHaveBeenCalledWith('family-expired');
  });
});
