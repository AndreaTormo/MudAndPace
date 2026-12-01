process.env.JWT_SECRET = 'test-secret';

jest.mock('../services/auth.service', () => ({
  me: jest.fn()
}));

jest.mock('../repositories/user.repository', () => ({
  findById: jest.fn()
}));

jest.mock('../repositories/access.token.repository', () => ({
  findActiveByJti: jest.fn()
}));

jest.mock('../repositories/refresh.token.repository', () => ({
  findActiveByJti: jest.fn()
}));

const jwt = require('jsonwebtoken');
const authService = require('../services/auth.service');
const userRepository = require('../repositories/user.repository');
const accessTokenRepository = require('../repositories/access.token.repository');
const refreshTokenRepository = require('../repositories/refresh.token.repository');
const {
  USER_ACCESS_COOKIE_NAME,
  USER_REFRESH_COOKIE_NAME
} = require('../utils/authCookie');
const { signAccessToken, verifyAccessToken } = require('../utils/jwt');
const authenticate = require('./authenticate.middleware');

const USER_ID = '665a1b2c3d4e5f6071829301';
const ISSUER = process.env.JWT_ISSUER || 'trail-running-api';
const AUDIENCE = process.env.JWT_AUDIENCE || 'trail-running-frontend';

function runMiddleware(middleware, req, res) {
  return new Promise((resolve, reject) => {
    middleware(req, res, (error) => (error ? reject(error) : resolve()));
  });
}

function rawUser(id, tokenVersion = 0) {
  return {
    _id: id,
    isActive: true,
    deleted_at: null,
    status: 'active',
    tokenVersion
  };
}

function publicUser(id, canManage = false) {
  return {
    _id: id,
    name: 'Test User',
    email: 'test@test.com',
    canManage,
    isActive: true,
    status: 'active'
  };
}

describe('authenticate.middleware', () => {
  let req;
  let res;

  beforeEach(() => {
    jest.resetAllMocks();
    req = { cookies: {}, headers: {} };
    res = { clearCookie: jest.fn() };
    userRepository.findById.mockImplementation(async (id) => rawUser(id));
    authService.me.mockImplementation(async (id) => publicUser(id));
  });

  test('valida la cookie de access contra access_tokens e hidrata con me', async () => {
    const signed = signAccessToken({ _id: USER_ID, tokenVersion: 0 });
    const payload = verifyAccessToken(signed.token);
    req.cookies[USER_ACCESS_COOKIE_NAME] = signed.token;
    accessTokenRepository.findActiveByJti.mockResolvedValue({
      userId: USER_ID,
      familyId: 'family-1'
    });

    await runMiddleware(authenticate, req, res);

    expect(accessTokenRepository.findActiveByJti).toHaveBeenCalledWith(payload.jti, expect.any(String));
    expect(userRepository.findById).toHaveBeenCalledWith(USER_ID);
    expect(authService.me).toHaveBeenCalledWith(USER_ID);
    expect(req.user).toMatchObject({ id: USER_ID, role: 'USER', canManage: false });
    expect(req.auth).toMatchObject({ jti: payload.jti, familyId: 'family-1', source: 'cookie' });
    expect(res.clearCookie).not.toHaveBeenCalled();
  });

  test('un access caducado rechaza la petición y limpia solo su cookie', async () => {
    const expiredAccess = jwt.sign(
      { type: 'access', ver: 0, jti: 'expired-jti' },
      'test-secret',
      {
        subject: USER_ID,
        expiresIn: -1,
        issuer: ISSUER,
        audience: AUDIENCE,
        algorithm: 'HS256'
      }
    );
    req.cookies[USER_ACCESS_COOKIE_NAME] = expiredAccess;
    req.cookies[USER_REFRESH_COOKIE_NAME] = 'refresh-token';

    await expect(runMiddleware(authenticate, req, res)).rejects.toMatchObject({
      statusCode: 401,
      code: 'TOKEN_EXPIRED'
    });

    expect(refreshTokenRepository.findActiveByJti).not.toHaveBeenCalled();
    expect(res.clearCookie).toHaveBeenCalledWith(USER_ACCESS_COOKIE_NAME, expect.any(Object));
    expect(res.clearCookie).not.toHaveBeenCalledWith(USER_REFRESH_COOKIE_NAME, expect.any(Object));
  });

  test('un access inválido limpia solo la cookie de access y conserva la de refresh', async () => {
    req.cookies[USER_ACCESS_COOKIE_NAME] = signAccessToken({ _id: USER_ID, tokenVersion: 0 }).token;
    req.cookies[USER_REFRESH_COOKIE_NAME] = 'refresh-token';
    accessTokenRepository.findActiveByJti.mockResolvedValue(null);

    await expect(runMiddleware(authenticate, req, res)).rejects.toMatchObject({
      statusCode: 401,
      code: 'INVALID_TOKEN'
    });

    expect(res.clearCookie).toHaveBeenCalledWith(USER_ACCESS_COOKIE_NAME, expect.any(Object));
    expect(res.clearCookie).not.toHaveBeenCalledWith(USER_REFRESH_COOKIE_NAME, expect.any(Object));
    expect(authService.me).not.toHaveBeenCalled();
  });
});
