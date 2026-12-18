const express = require('express');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const controller = require('../controllers/payment_stripe.controller');
const authenticate = require('../middlewares/authenticate.middleware');
const authorize = require('../middlewares/authorize.middleware');
const validate = require('../middlewares/validate.middleware');
const { sendError } = require('../utils/response');
const idempotency = require('../middlewares/idempotency.middleware');
const { orderIdParamsSchema } = require('../validators/payment_stripe.validator');

const router = express.Router();

function tooManyRequests(req, res) {
  return sendError(
    res,
    429,
    'TOO_MANY_REQUESTS',
    'Demasiadas peticiones de pago. Inténtalo de nuevo más tarde.'
  );
}

const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip),
  standardHeaders: true,
  legacyHeaders: false,
  handler: tooManyRequests
});

router.post('/webhook/stripe', controller.stripeWebhook);

router.post(
  '/:orderId/intent',
  authenticate,
  authorize.userOnly,
  paymentLimiter,
  validate(orderIdParamsSchema, 'params'),
  controller.createIntent
);

router.post(
  '/:orderId/confirm',
  authenticate,
  authorize.userOnly,
  paymentLimiter,
  validate(orderIdParamsSchema, 'params'),
  idempotency.paymentConfirm,
  controller.confirmOrder
);

module.exports = router;
