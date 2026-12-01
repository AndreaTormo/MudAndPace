const service = require('../services/auth.service');
const {
  ACCESS_COOKIE_NAME,
  ADMIN_REFRESH_COOKIE_NAME,
  USER_ACCESS_COOKIE_NAME,
  USER_REFRESH_COOKIE_NAME,
  accessCookieOptions,
  adminRefreshCookieOptions,
  clearAllAuthCookies,
  clearLegacyCookies,
  userAccessCookieOptions,
  userRefreshCookieOptions
} = require('../utils/authCookie');

class AuthController {
  async login(req, res, next) {
    try {
      const session = await service.login(req.body, {
        ip: req.ip,
        userAgent: req.get('user-agent')
      });

      if (session.role === 'USER') {
        res.cookie(
          USER_ACCESS_COOKIE_NAME,
          session.accessToken,
          userAccessCookieOptions(session.expiresAt)
        );
        res.cookie(
          USER_REFRESH_COOKIE_NAME,
          session.refreshToken,
          userRefreshCookieOptions(session.refreshExpiresAt)
        );
        res.clearCookie(ACCESS_COOKIE_NAME, accessCookieOptions());
        res.clearCookie(ADMIN_REFRESH_COOKIE_NAME, adminRefreshCookieOptions());
      } else {
        res.cookie(
          ADMIN_REFRESH_COOKIE_NAME,
          session.refreshToken,
          adminRefreshCookieOptions(session.refreshExpiresAt)
        );
        res.clearCookie(ACCESS_COOKIE_NAME, accessCookieOptions());
        res.clearCookie(USER_ACCESS_COOKIE_NAME, userAccessCookieOptions());
        res.clearCookie(USER_REFRESH_COOKIE_NAME, userRefreshCookieOptions());
      }
      clearLegacyCookies(res);

      return res.status(200).json({
        success: true,
        message: 'Sesión iniciada correctamente',
        data: {
          ...(session.role === 'USER' ? { expiresAt: session.expiresAt } : {}),
          refreshExpiresAt: session.refreshExpiresAt,
          user: session.user
        }
      });
    } catch (error) {
      clearAllAuthCookies(res);
      return next(error);
    }
  }

  async userLogin(req, res, next) {
    try {
      const session = await service.loginUser(req.body, {
        ip: req.ip,
        userAgent: req.get('user-agent')
      });

      res.cookie(USER_ACCESS_COOKIE_NAME, session.accessToken, userAccessCookieOptions(session.expiresAt));
      res.cookie(USER_REFRESH_COOKIE_NAME, session.refreshToken, userRefreshCookieOptions(session.refreshExpiresAt));
      res.clearCookie(ACCESS_COOKIE_NAME, accessCookieOptions());
      res.clearCookie(ADMIN_REFRESH_COOKIE_NAME, adminRefreshCookieOptions());
      clearLegacyCookies(res);

      return res.status(200).json({
        success: true,
        message: 'Sesión iniciada correctamente',
        data: {
          expiresAt: session.expiresAt,
          refreshExpiresAt: session.refreshExpiresAt,
          user: session.user
        }
      });
    } catch (error) {
      clearAllAuthCookies(res);
      return next(error);
    }
  }

  async refresh(req, res, next) {
    try {
      const userRefresh = req.cookies?.[USER_REFRESH_COOKIE_NAME];
      const adminRefresh = req.cookies?.[ADMIN_REFRESH_COOKIE_NAME];
      const refreshToken = userRefresh || adminRefresh;
      const expectedRole = userRefresh ? 'USER' : 'ADMIN';

      const session = await service.refresh(
        refreshToken,
        {
          ip: req.ip,
          userAgent: req.get('user-agent')
        },
        expectedRole
      );

      if (expectedRole === 'ADMIN') {
        res.cookie(ACCESS_COOKIE_NAME, session.accessToken, accessCookieOptions(session.expiresAt));
        res.clearCookie(USER_ACCESS_COOKIE_NAME, userAccessCookieOptions());
      } else {
        res.cookie(USER_ACCESS_COOKIE_NAME, session.accessToken, userAccessCookieOptions(session.expiresAt));
        res.clearCookie(ACCESS_COOKIE_NAME, accessCookieOptions());
      }
      clearLegacyCookies(res);

      return res.status(200).json({
        success: true,
        message: 'Sesión renovada correctamente',
        data: {
          expiresAt: session.expiresAt,
          refreshExpiresAt: session.refreshExpiresAt,
          user: session.user
        }
      });
    } catch (error) {
      clearAllAuthCookies(res);
      return next(error);
    }
  }

  async logout(req, res, next) {
    try {
      const result = await service.logout({
        accessToken: req.cookies?.[ACCESS_COOKIE_NAME] || req.cookies?.[USER_ACCESS_COOKIE_NAME],
        refreshToken: req.cookies?.[USER_REFRESH_COOKIE_NAME] || req.cookies?.[ADMIN_REFRESH_COOKIE_NAME]
      });
      clearAllAuthCookies(res);

      return res.status(200).json({
        success: true,
        message: result.message
      });
    } catch (error) {
      clearAllAuthCookies(res);
      return next(error);
    }
  }

  async me(req, res, next) {
    try {
      const user = await service.me(req.user.id);

      return res.status(200).json({
        success: true,
        message: 'Usuario autenticado obtenido correctamente',
        data: user
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = new AuthController();
