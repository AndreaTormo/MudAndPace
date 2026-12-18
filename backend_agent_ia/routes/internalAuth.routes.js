const express = require('express');
const { rateLimit } = require('express-rate-limit');

const controller = require('../controllers/internalAuth.controller');
const internalKey = require('../middlewares/internalKey.middleware');
const validate = require('../middlewares/validate.middleware');
const {
  welcomeSchema,
  loginFailureSchema,
  loginSuccessSchema,
  verifyOtpSchema,
  forgotSchema,
  resetSchema
} = require('../validators/internalAuth.validator');

const router = express.Router();

const internalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  standardHeaders: true,
  legacyHeaders: false,
  handler(req, res) {
    return res.status(429).json({
      error: {
        code: 'TOO_MANY_REQUESTS',
        message: 'Demasiadas solicitudes internas. Inténtalo de nuevo más tarde.'
      }
    });
  }
});

router.use(internalLimiter);
router.use(internalKey);

router.post('/notifications/welcome', validate(welcomeSchema), controller.welcome);
router.post('/login/failure', validate(loginFailureSchema), controller.loginFailure);
router.post('/login/success', validate(loginSuccessSchema), controller.loginSuccess);
router.post('/login/verify-otp', validate(verifyOtpSchema), controller.verifyLoginOtp);
router.post('/password/forgot', validate(forgotSchema), controller.forgotPassword);
router.post('/password/reset', validate(resetSchema), controller.resetPassword);

module.exports = router;
