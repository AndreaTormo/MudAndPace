const express = require('express');
const { rateLimit } = require('express-rate-limit');
const controller = require('../controllers/user.controller');
const { sendError } = require('../utils/response');
const authenticate = require('../middlewares/authenticate.middleware');
const authorize = require('../middlewares/authorize.middleware');
const validate = require('../middlewares/validate.middleware');
const {
  idParamsSchema,
  updateUserSchema,
  createUserSchema,
  listUserQuerySchema,
  activationSchema
} = require('../validators/user.validator');
const { registerSchema } = require('../validators/auth.validator');

const router = express.Router();

const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler(req, res) {
    return sendError(
      res,
      429,
      'TOO_MANY_REQUESTS',
      'Demasiados intentos de registro. Inténtalo de nuevo más tarde.'
    );
  }
});

router.post('/register', registerLimiter, validate(registerSchema), controller.register);

router.use(authenticate);

router.post('/', authorize(), validate(createUserSchema), controller.create);
router.get('/', authorize(), validate(listUserQuerySchema, 'query'), controller.getAll);
router.get('/:id', validate(idParamsSchema, 'params'), authorize('id'), controller.getById);
router.patch(
  '/:id',
  validate(idParamsSchema, 'params'),
  authorize('id'),
  validate(updateUserSchema),
  controller.patch
);
router.patch(
  '/:id/activation',
  validate(idParamsSchema, 'params'),
  authorize(),
  validate(activationSchema),
  controller.setActivation
);
router.delete('/:id', validate(idParamsSchema, 'params'), authorize(), controller.softDelete);

module.exports = router;
