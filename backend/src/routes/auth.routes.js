const express = require('express');
const { rateLimit } = require('express-rate-limit');
const controller = require('../controllers/auth.controller');
const authenticate = require('../middlewares/authenticate.middleware');
const validate = require('../middlewares/validate.middleware');
const { sendError } = require('../utils/response');
const {
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyLoginOtpSchema
} = require('../validators/auth.validator');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler(req, res) {
    return sendError(
      res,
      429,
      'TOO_MANY_REQUESTS',
      'Demasiadas solicitudes. Inténtalo de nuevo más tarde.'
    );
  }
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler(req, res) {
    return sendError(
      res,
      429,
      'TOO_MANY_REQUESTS',
      'Demasiados intentos de inicio de sesión. Inténtalo de nuevo más tarde.'
    );
  }
});

const userLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler(req, res) {
    return sendError(
      res,
      429,
      'TOO_MANY_REQUESTS',
      'Demasiados intentos de inicio de sesión. Inténtalo de nuevo más tarde.'
    );
  }
});

const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler(req, res) {
    return sendError(
      res,
      429,
      'TOO_MANY_REQUESTS',
      'Demasiadas solicitudes. Inténtalo de nuevo más tarde.'
    );
  }
});

const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler(req, res) {
    return sendError(
      res,
      429,
      'TOO_MANY_REQUESTS',
      'Demasiadas solicitudes de recuperación. Inténtalo de nuevo más tarde.'
    );
  }
});

const resetPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler(req, res) {
    return sendError(
      res,
      429,
      'TOO_MANY_REQUESTS',
      'Demasiados intentos de restablecimiento. Inténtalo de nuevo más tarde.'
    );
  }
});

const verifyOtpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler(req, res) {
    return sendError(
      res,
      429,
      'TOO_MANY_REQUESTS',
      'Demasiados intentos de verificación. Inténtalo de nuevo más tarde.'
    );
  }
});

router.post('/login', loginLimiter, validate(loginSchema), controller.login);
router.post('/user/login', userLoginLimiter, validate(loginSchema), controller.userLogin);
router.post('/login/verify-otp', verifyOtpLimiter, validate(verifyLoginOtpSchema), controller.verifyLoginOtp);
router.post('/forgot-password', forgotPasswordLimiter, validate(forgotPasswordSchema), controller.forgotPassword);
router.post('/reset-password', resetPasswordLimiter, validate(resetPasswordSchema), controller.resetPassword);
router.post('/refresh', refreshLimiter, controller.refresh);
router.post('/logout', authLimiter, controller.logout);
router.get('/me', authLimiter, authenticate, controller.me);

module.exports = router;
