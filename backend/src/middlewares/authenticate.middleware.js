const mongoose = require('mongoose');
const authService = require('../services/auth.service');
const userRepository = require('../repositories/user.repository');
const accessTokenRepository = require('../repositories/access.token.repository');
const { AppError } = require('../utils/appError');
const {
  ACCESS_COOKIE_NAME,
  USER_ACCESS_COOKIE_NAME,
  clearAccessCookieOptions,
  clearUserCookieOptions
} = require('../utils/authCookie');
const { verifyAccessToken, hashToken, normalizeRole } = require('../utils/jwt');

function cookieValue(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function toRequestUser(publicUser) {
  const role = normalizeRole(publicUser.canManage ? 'ADMIN' : 'USER');

  return {
    id: String(publicUser._id),
    name: publicUser.name,
    email: publicUser.email,
    role,
    roleName: role,
    isActive: publicUser.isActive,
    status: publicUser.status,
    canManage: publicUser.canManage ?? false
  };
}

async function loadUser(payload) {
  const user = await userRepository.findById(payload.sub);
  if (!user || !user.isActive || user.deleted_at || user.status === 'blocked') {
    throw new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED');
  }

  if (Number(payload.ver ?? 0) !== Number(user.tokenVersion ?? 0)) {
    throw new AppError('Invalid token', 401, 'INVALID_TOKEN');
  }

  return authService.me(payload.sub);
}

function assertRole(publicUser, expectedRole) {
  if (expectedRole && normalizeRole(publicUser.canManage ? 'ADMIN' : 'USER') !== expectedRole) {
    throw new AppError('Invalid token', 401, 'INVALID_TOKEN');
  }
}

async function authenticateAccessToken(req, token, source, expectedRole) {
  const payload = verifyAccessToken(token);

  if (!payload.sub || !mongoose.isValidObjectId(payload.sub) || !payload.jti) {
    throw new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED');
  }

  const accessSession = await accessTokenRepository.findActiveByJti(payload.jti, hashToken(token));
  if (!accessSession || String(accessSession.userId) !== String(payload.sub)) {
    throw new AppError('Invalid token', 401, 'INVALID_TOKEN');
  }

  const publicUser = await loadUser(payload);
  assertRole(publicUser, expectedRole);

  req.user = toRequestUser(publicUser);
  req.auth = {
    jti: payload.jti,
    token,
    source,
    familyId: accessSession.familyId || null
  };
}

async function authenticate(req, res, next) {
  const cookies = req.cookies || {};
  const userAccessCookie = cookieValue(cookies[USER_ACCESS_COOKIE_NAME]);
  const adminAccessCookie = cookieValue(cookies[ACCESS_COOKIE_NAME]);
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);

  let token = null;
  let source = null;
  let expectedRole = null;

  if (userAccessCookie) {
    token = userAccessCookie;
    source = 'cookie';
    expectedRole = 'USER';
  } else if (adminAccessCookie) {
    token = adminAccessCookie;
    source = 'cookie';
    expectedRole = 'ADMIN';
  } else if (match) {
    token = match[1].trim();
    source = 'bearer';
  }

  try {
    if (!token) {
      throw new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED');
    }

    await authenticateAccessToken(req, token, source, expectedRole);
    return next();
  } catch (error) {
    if (userAccessCookie) {
      res.clearCookie(USER_ACCESS_COOKIE_NAME, clearUserCookieOptions());
    } else if (adminAccessCookie) {
      res.clearCookie(ACCESS_COOKIE_NAME, clearAccessCookieOptions());
    }
    return next(error);
  }
}

module.exports = authenticate;
