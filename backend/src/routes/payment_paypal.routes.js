const express = require('express');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const controller = require('../controllers/payment_paypal.controller');
const authenticate = require('../middlewares/authenticate.middleware');
const authorize = require('../middlewares/authorize.middleware');
const validate = require('../middlewares/validate.middleware');
const { sendError } = require('../utils/response');
const idempotency = require('../middlewares/idempotency.middleware');
const { orderIdParamsSchema } = require('../validators/payment_paypal.validator');

const router = express.Router();

const paypalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip),
  standardHeaders: true,
  legacyHeaders: false,
  handler(req, res) {
    return sendError(
      res,
      429,
      'TOO_MANY_REQUESTS',
      'Demasiadas peticiones de pago. Inténtalo de nuevo más tarde.'
    );
  }
});

router.post(
  '/:orderId/pay',
  authenticate,
  authorize.userOnly,
  paypalLimiter,
  validate(orderIdParamsSchema, 'params'),
  idempotency.paymentConfirm,
  controller.pay
);

module.exports = router;
