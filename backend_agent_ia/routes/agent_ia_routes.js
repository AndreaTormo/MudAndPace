const express = require('express');
const { rateLimit } = require('express-rate-limit');

const controller = require('../controllers/agent_ia_controller');
const authenticate = require('../middlewares/authenticate.middleware');
const validate = require('../middlewares/validate.middleware');
const { chatSchema } = require('../validators/agent_ia.validator');
const weatherRoutes = require('./weather.routes');
const activityRoutes = require('./activity.routes');
const commentAnalysisRoutes = require('./commentAnalysis.routes');

const router = express.Router();

function positiveInteger(value, fallback) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

const chatWindowMs = positiveInteger(process.env.AI_CHAT_RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000);
const chatLimit = positiveInteger(process.env.AI_CHAT_RATE_LIMIT_MAX, 20);

const chatLimiter = rateLimit({
  windowMs: chatWindowMs,
  limit: chatLimit,
  keyGenerator: (req) => req.user.id,
  standardHeaders: true,
  legacyHeaders: false,
  handler(req, res) {
    return res.status(429).json({
      error: {
        code: 'TOO_MANY_REQUESTS',
        message: 'Has alcanzado el límite de mensajes al asistente. Inténtalo de nuevo más tarde.'
      }
    });
  }
});

router.post('/chat', authenticate, chatLimiter, validate(chatSchema), controller.chat);
router.use('/weather', weatherRoutes);
router.use('/activities', activityRoutes);
router.use('/comments', commentAnalysisRoutes);

module.exports = router;
