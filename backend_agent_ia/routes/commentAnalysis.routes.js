const express = require('express');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const controller = require('../controllers/commentAnalysis.controller');
const authenticate = require('../middlewares/authenticate.middleware');
const validate = require('../middlewares/validate.middleware');
const authenticateAdmin = require('../middlewares/authenticateAdmin.middleware');
const { summaryParamsSchema, sentimentQuerySchema } = require('../validators/commentAnalysis.validator');

const router = express.Router();

function positiveInteger(value, fallback) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function tooManyRequests(req, res) {
  return res.status(429).json({
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Has alcanzado el límite de solicitudes al análisis de comentarios. Inténtalo de nuevo más tarde.'
    }
  });
}

const summaryLimiter = rateLimit({
  windowMs: positiveInteger(process.env.AI_SUMMARY_RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
  limit: positiveInteger(process.env.AI_SUMMARY_RATE_LIMIT_MAX, 10),
  keyGenerator: (req) => req.user.id,
  standardHeaders: true,
  legacyHeaders: false,
  handler: tooManyRequests
});

const sentimentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip),
  standardHeaders: true,
  legacyHeaders: false,
  handler: tooManyRequests
});

router.get(
  '/sentiment',
  authenticateAdmin,
  sentimentLimiter,
  validate(sentimentQuerySchema, 'query'),
  controller.getSentiment
);
router.get(
  '/:departureId/summary',
  authenticate,
  summaryLimiter,
  validate(summaryParamsSchema, 'params'),
  controller.getSummary
);

module.exports = router;
