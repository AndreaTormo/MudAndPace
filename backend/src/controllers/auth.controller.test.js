jest.mock('../services/auth.service', () => ({
  login: jest.fn(),
  refresh: jest.fn()
}));

const service = require('../services/auth.service');
const controller = require('./auth.controller');
const {
  ACCESS_COOKIE_NAME,
  ADMIN_REFRESH_COOKIE_NAME
} = require('../utils/authCookie');

function createResponse() {
  return {
    cookie: jest.fn(),
    clearCookie: jest.fn(),
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis()
  };
}

describe('AuthController admin cookies', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('keeps admin login refresh-only until the first refresh', async () => {
    service.login.mockResolvedValue({
      role: 'ADMIN',
      refreshToken: 'admin-refresh',
      refreshExpiresAt: '2026-12-21T00:00:00.000Z',
      user: { _id: 'admin-id' }
    });
    const res = createResponse();

    await controller.login(
      { body: {}, ip: '127.0.0.1', get: () => 'test-agent' },
      res,
      jest.fn()
    );

    expect(res.cookie).toHaveBeenCalledWith(
      ADMIN_REFRESH_COOKIE_NAME,
      'admin-refresh',
      expect.any(Object)
    );
    expect(res.cookie).not.toHaveBeenCalledWith(
      ACCESS_COOKIE_NAME,
      expect.anything(),
      expect.anything()
    );
  });

  it('sets the admin access cookie returned by refresh instead of clearing it', async () => {
    service.refresh.mockResolvedValue({
      role: 'ADMIN',
      accessToken: 'admin-access',
      refreshToken: 'rotated-admin-refresh',
      expiresAt: '2026-12-14T12:00:00.000Z',
      refreshExpiresAt: '2026-12-21T00:00:00.000Z',
      user: { _id: 'admin-id' }
    });
    const res = createResponse();

    await controller.refresh(
      {
        cookies: { [ADMIN_REFRESH_COOKIE_NAME]: 'admin-refresh' },
        ip: '127.0.0.1',
        get: () => 'test-agent'
      },
      res,
      jest.fn()
    );

    expect(res.cookie).toHaveBeenCalledWith(
      ACCESS_COOKIE_NAME,
      'admin-access',
      expect.any(Object)
    );
    expect(res.clearCookie).not.toHaveBeenCalledWith(
      ACCESS_COOKIE_NAME,
      expect.anything()
    );
  });
});
