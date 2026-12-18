const crypto = require('crypto');
const mongoose = require('mongoose');
const userRepository = require('../repositories/user.repository');
const profileRepository = require('../repositories/profile.repository');
const accessTokenRepository = require('../repositories/access.token.repository');
const refreshTokenRepository = require('../repositories/refresh.token.repository');
const agentInternal = require('./agentInternal.service');
const { AppError, normalizeAppError } = require('../utils/appError');
const {
  signAccessToken,
  signRefreshToken,
  verifyAccessTokenAllowExpired,
  verifyRefreshTokenAllowExpired,
  hashToken,
  normalizeRole
} = require('../utils/jwt');
const { toPublicUser } = require('../utils/publicUser');
const { validateService } = require('../utils/validation');
const { comparePassword } = require('../utils/passwrd');
const {
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyLoginOtpSchema
} = require('../validators/auth.validator');
const { roleValues } = require('../validators/user.validator');

const RESET_GENERIC_MESSAGE =
  'Si el correo existe, recibirás un código para restablecer la contraseña.';

async function revokeReusedRefreshFamily(session) {
  console.warn('Refresh token reuse detected', {
    userId: String(session.userId),
    familyId: session.familyId,
    tokenId: session.jti
  });
  await Promise.all([
    refreshTokenRepository.revokeFamily(session.familyId),
    accessTokenRepository.deleteByFamily(session.familyId)
  ]);
}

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

  async persistAccessToken(user, access, familyId, meta = {}) {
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

  async issueAccessToken(user, familyId, meta = {}) {
    return this.persistAccessToken(user, signAccessToken(user), familyId, meta);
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

  async buildSession(user, profile, meta = {}) {
    const role = normalizeRole(user.role);

    if (role === 'USER') {
      const tokens = await this.issueTokens(user, meta);

      return {
        ...tokens,
        role: 'USER',
        user: toPublicUser(user, profile)
      };
    }

    const familyId = crypto.randomUUID();
    const refresh = await this.issueRefreshToken(user, familyId, meta);

    return {
      refreshToken: refresh.token,
      refreshExpiresAt: refresh.expiresAt,
      role: 'ADMIN',
      user: toPublicUser(user, profile)
    };
  }

  registerLoginSuccessSafely(user, meta = {}) {
    void agentInternal
      .registerLoginSuccess({ email: user.email, ip: meta.ip })
      .catch((error) =>
        console.error('No se pudo reiniciar el contador de intentos en la IA:', error.message)
      );
  }

  async handleLoginFailure(data, meta, error) {
    if (!(error instanceof AppError) || error.code !== 'INVALID_CREDENTIALS') {
      return null;
    }

    try {
      const result = await agentInternal.registerLoginFailure({
        email: data.email,
        ip: meta.ip,
        userAgent: meta.userAgent
      });

      if (!result?.otpRequired) {
        return null;
      }

      return {
        otpRequired: true,
        challengeToken: result.challengeToken,
        expiresAt: result.expiresAt,
        delivery: result.delivery,
        ...(result.notice ? { notice: result.notice } : {}),
        ...(result.retryAfter ? { retryAfter: result.retryAfter } : {})
      };
    } catch (agentError) {
      console.error('No se pudo registrar el intento fallido en la IA:', agentError.message);
      return null;
    }
  }

  async login(data, meta = {}) {
    try {
      let credentials;

      try {
        credentials = await this.authenticateCredentials(data);
      } catch (error) {
        const challenge = await this.handleLoginFailure(data, meta, error);
        if (challenge) {
          return challenge;
        }
        throw error;
      }

      const { user, profile } = credentials;
      this.registerLoginSuccessSafely(user, meta);

      return this.buildSession(user, profile, meta);
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async loginUser(data, meta = {}) {
    try {
      let credentials;

      try {
        credentials = await this.authenticateCredentials(data);
      } catch (error) {
        const challenge = await this.handleLoginFailure(data, meta, error);
        if (challenge) {
          return challenge;
        }
        throw error;
      }

      const { user, profile } = credentials;

      if (normalizeRole(user.role) !== 'USER') {
        throw new AppError('Este acceso es solo para usuarios', 403, 'INVALID_ROLE');
      }

      this.registerLoginSuccessSafely(user, meta);

      return this.buildSession(user, profile, meta);
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async verifyLoginOtp(challengeToken, code, meta = {}) {
    try {
      const input = validateService(verifyLoginOtpSchema, { challengeToken, code });
      const result = await agentInternal.verifyLoginOtp({ ...input, ip: meta.ip });

      if (!result?.userId) {
        throw new AppError('El código no es válido o ha caducado', 401, 'INVALID_OR_EXPIRED_CODE');
      }

      const user = await userRepository.findById(result.userId);

      if (!user || !user.isActive || user.deleted_at || user.status === 'blocked') {
        throw new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED');
      }

      if (!roleValues.includes(user.role)) {
        throw new AppError('El rol del usuario no es válido', 403, 'INVALID_ROLE');
      }

      const profile = await profileRepository.findByUserId(user._id);

      return this.buildSession(user, profile, meta);
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async forgotPassword(email) {
    const input = validateService(forgotPasswordSchema, { email });

    try {
      await agentInternal.requestPasswordReset(input);
    } catch (error) {
      console.error('No se pudo solicitar el reset de contraseña en la IA:', error.message);
    }

    return { message: RESET_GENERIC_MESSAGE };
  }

  async resetPassword(email, code, password) {
    try {
      const input = validateService(resetPasswordSchema, { email, code, password });
      const result = await agentInternal.resetPassword(input);

      return {
        message: result?.message || 'Contraseña actualizada correctamente.'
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
      const payload = verifyRefreshTokenAllowExpired(token);

      if (!payload.sub || !mongoose.isValidObjectId(payload.sub) || !payload.jti) {
        throw new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED');
      }

      const refreshSession = await refreshTokenRepository.findByJti(
        payload.jti,
        hashToken(token)
      );
      if (!refreshSession || String(refreshSession.userId) !== String(payload.sub)) {
        if (Number.isFinite(payload.exp) && payload.exp * 1000 <= Date.now()) {
          throw new AppError('Token expired', 401, 'TOKEN_EXPIRED');
        }
        throw new AppError('Invalid token', 401, 'INVALID_TOKEN');
      }

      if (refreshSession.revokedAt) {
        await revokeReusedRefreshFamily(refreshSession);
        throw new AppError('Refresh token reused', 401, 'REFRESH_TOKEN_REUSED');
      }

      if (
        (Number.isFinite(payload.exp) && payload.exp * 1000 <= Date.now()) ||
        new Date(refreshSession.expiresAt).getTime() <= Date.now()
      ) {
        throw new AppError('Token expired', 401, 'TOKEN_EXPIRED');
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

      const nextRefresh = await this.issueRefreshToken(user, refreshSession.familyId, meta);
      const access = signAccessToken(user);
      try {
        await this.persistAccessToken(user, access, refreshSession.familyId, meta);
      } catch (error) {
        await Promise.all([
          refreshTokenRepository.deleteByJti(nextRefresh.jti),
          accessTokenRepository.deleteByJti(access.jti)
        ]);
        throw error;
      }

      let rotated;
      try {
        rotated = await refreshTokenRepository.rotateByJti(
          refreshSession.jti,
          nextRefresh.jti
        );
      } catch (error) {
        await Promise.all([
          refreshTokenRepository.deleteByJti(nextRefresh.jti),
          accessTokenRepository.deleteByJti(access.jti)
        ]);
        throw error;
      }

      if (!rotated) {
        await revokeReusedRefreshFamily(refreshSession);
        throw new AppError('Refresh token reused', 401, 'REFRESH_TOKEN_REUSED');
      }

      try {
        await refreshTokenRepository.extendFamilyExpiry(
          refreshSession.familyId,
          new Date(nextRefresh.expiresAt)
        );
      } catch (error) {
        await Promise.all([
          refreshTokenRepository.revokeFamily(refreshSession.familyId),
          accessTokenRepository.deleteByFamily(refreshSession.familyId)
        ]);
        throw error;
      }

      await accessTokenRepository.deleteByFamilyExcept(
        refreshSession.familyId,
        access.jti
      );
      const profile = await profileRepository.findByUserId(user._id);

      return {
        accessToken: access.token,
        refreshToken: nextRefresh.token,
        expiresAt: access.expiresAt,
        refreshExpiresAt: new Date(nextRefresh.expiresAt).toISOString(),
        role: normalizeRole(user.role),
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
