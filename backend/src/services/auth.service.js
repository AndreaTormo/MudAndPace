const crypto = require('crypto');
const mongoose = require('mongoose');
const userRepository = require('../repositories/user.repository');
const profileRepository = require('../repositories/profile.repository');
const accessTokenRepository = require('../repositories/access.token.repository');
const refreshTokenRepository = require('../repositories/refresh.token.repository');
const { AppError, normalizeAppError } = require('../utils/appError');
const {
  signAccessToken,
  signRefreshToken,
  verifyAccessTokenAllowExpired,
  verifyRefreshToken,
  verifyRefreshTokenAllowExpired,
  hashToken,
  normalizeRole
} = require('../utils/jwt');
const { toPublicUser } = require('../utils/publicUser');
const { validateService } = require('../utils/validation');
const { comparePassword } = require('../utils/passwrd');
const { loginSchema } = require('../validators/auth.validator');
const { roleValues } = require('../validators/user.validator');

class AuthService {
  async authenticateCredentials(data) {
    const input = validateService(loginSchema, data);
    const user = await userRepository.findByEmail(input.email, { withPassword: true });

    if (!user || !user.passwordHash || !(await comparePassword(input.password, user.passwordHash))) {
      throw new AppError('Email o contraseña incorrectos', 401, 'INVALID_CREDENTIALS');
    }

    if (!user.isActive || user.deleted_at || user.status === 'blocked') {
      throw new AppError('La cuenta está desactivada', 403, 'ACCOUNT_DISABLED');
    }

    if (!roleValues.includes(user.role)) {
      throw new AppError('El rol del usuario no es válido', 403, 'INVALID_ROLE');
    }

    const profile = await profileRepository.findByUserId(user._id);
    return { user, profile };
  }

  tokenMeta(meta = {}) {
    return {
      ip: meta.ip || null,
      userAgent: meta.userAgent || null
    };
  }

  async issueAccessToken(user, familyId, meta = {}) {
    const access = signAccessToken(user);

    await accessTokenRepository.create({
      userId: user._id,
      jti: access.jti,
      tokenHash: hashToken(access.token),
      familyId,
      expiresAt: new Date(access.expiresAt),
      ...this.tokenMeta(meta)
    });

    return access;
  }

  async issueRefreshToken(user, familyId, meta = {}) {
    const refresh = signRefreshToken(user);

    await refreshTokenRepository.create({
      userId: user._id,
      jti: refresh.jti,
      tokenHash: hashToken(refresh.token),
      familyId,
      expiresAt: new Date(refresh.expiresAt),
      ...this.tokenMeta(meta)
    });

    return refresh;
  }

  async issueTokens(user, meta = {}) {
    const familyId = crypto.randomUUID();
    const access = await this.issueAccessToken(user, familyId, meta);
    const refresh = await this.issueRefreshToken(user, familyId, meta);

    return {
      accessToken: access.token,
      refreshToken: refresh.token,
      expiresAt: access.expiresAt,
      refreshExpiresAt: refresh.expiresAt,
      familyId
    };
  }

  async login(data, meta = {}) {
    try {
      const { user, profile } = await this.authenticateCredentials(data);
      const role = normalizeRole(user.role);

      if (role === 'USER') {
        const tokens = await this.issueTokens(user, meta);

        return {
          ...tokens,
          role: 'USER',
          user: toPublicUser(user, profile)
        };
      }

      if (role !== 'ADMIN') {
        throw new AppError('Este acceso es solo para administradores', 403, 'INVALID_ROLE');
      }

      const familyId = crypto.randomUUID();
      const refresh = await this.issueRefreshToken(user, familyId, meta);

      return {
        refreshToken: refresh.token,
        refreshExpiresAt: refresh.expiresAt,
        role: 'ADMIN',
        user: toPublicUser(user, profile)
      };
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async loginUser(data, meta = {}) {
    try {
      const { user, profile } = await this.authenticateCredentials(data);

      if (normalizeRole(user.role) !== 'USER') {
        throw new AppError('Este acceso es solo para usuarios', 403, 'INVALID_ROLE');
      }

      const tokens = await this.issueTokens(user, meta);

      return {
        ...tokens,
        user: toPublicUser(user, profile)
      };
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async refresh(refreshToken, meta = {}, expectedRole = null) {
    try {
      if (typeof refreshToken !== 'string' || !refreshToken.trim()) {
        throw new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED');
      }

      const token = refreshToken.trim();
      const payload = verifyRefreshToken(token);

      if (!payload.sub || !mongoose.isValidObjectId(payload.sub) || !payload.jti) {
        throw new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED');
      }

      const refreshSession = await refreshTokenRepository.findActiveByJti(
        payload.jti,
        hashToken(token)
      );
      if (!refreshSession || String(refreshSession.userId) !== String(payload.sub)) {
        throw new AppError('Invalid token', 401, 'INVALID_TOKEN');
      }

      const user = await userRepository.findById(payload.sub);
      if (!user || !user.isActive || user.deleted_at || user.status === 'blocked') {
        throw new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED');
      }

      if (Number(payload.ver ?? 0) !== Number(user.tokenVersion ?? 0)) {
        throw new AppError('Invalid token', 401, 'INVALID_TOKEN');
      }

      if (expectedRole && normalizeRole(user.role) !== expectedRole) {
        throw new AppError('Invalid token', 401, 'INVALID_TOKEN');
      }

      await accessTokenRepository.deleteByFamily(refreshSession.familyId);
      const access = await this.issueAccessToken(user, refreshSession.familyId, meta);
      const profile = await profileRepository.findByUserId(user._id);

      return {
        accessToken: access.token,
        expiresAt: access.expiresAt,
        refreshExpiresAt: new Date(refreshSession.expiresAt).toISOString(),
        user: toPublicUser(user, profile)
      };
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async logout({ accessToken, refreshToken } = {}) {
    try {
      const accessSessions = [];
      const refreshSessions = [];

      if (typeof accessToken === 'string' && accessToken.trim()) {
        const token = accessToken.trim();
        try {
          const payload = verifyAccessTokenAllowExpired(token);
          if (payload.sub && payload.jti) {
            const session = await accessTokenRepository.findByJti(payload.jti, hashToken(token));
            if (session && String(session.userId) === String(payload.sub)) {
              accessSessions.push(session);
            }
          }
        } catch {}
      }

      if (typeof refreshToken === 'string' && refreshToken.trim()) {
        const token = refreshToken.trim();
        try {
          const payload = verifyRefreshTokenAllowExpired(token);
          if (payload.sub && payload.jti) {
            const session = await refreshTokenRepository.findByJti(payload.jti, hashToken(token));
            if (session && String(session.userId) === String(payload.sub)) {
              refreshSessions.push(session);
            }
          }
        } catch {}
      }

      const familyIds = [
        ...new Set(
          [...accessSessions, ...refreshSessions]
            .map((session) => session.familyId)
            .filter(Boolean)
        )
      ];

      await Promise.all([
        ...accessSessions.map((session) => accessTokenRepository.deleteByJti(session.jti)),
        ...refreshSessions.map((session) => refreshTokenRepository.deleteByJti(session.jti)),
        ...familyIds.map((familyId) => accessTokenRepository.deleteByFamily(familyId)),
        ...familyIds.map((familyId) => refreshTokenRepository.deleteByFamily(familyId))
      ]);

      return { message: 'Sesión cerrada correctamente' };
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async me(userId) {
    try {
      const user = await userRepository.findById(userId);

      if (!user) {
        throw new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED');
      }

      const profile = await profileRepository.findByUserId(user._id);

      return toPublicUser(user, profile);
    } catch (error) {
      throw normalizeAppError(error);
    }
  }
}

module.exports = new AuthService();
