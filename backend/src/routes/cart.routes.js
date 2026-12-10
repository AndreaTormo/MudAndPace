const express = require('express');
const controller = require('../controllers/cart.controller');
const authenticate = require('../middlewares/authenticate.middleware');
const authorize = require('../middlewares/authorize.middleware');
const validate = require('../middlewares/validate.middleware');
const idempotency = require('../middlewares/idempotency.middleware');
const {
  addCartItemSchema,
  updateCartItemSchema,
  cartItemParamsSchema
} = require('../validators/cart.validator');

const router = express.Router();

router.use(authenticate, authorize.userOnly);

router.get('/', controller.get);
router.post('/items', validate(addCartItemSchema, 'body'), idempotency.cart, controller.addItem);
router.patch(
  '/items/:itemId',
  validate(cartItemParamsSchema, 'params'),
  validate(updateCartItemSchema, 'body'),
  idempotency.cart,
  controller.updateItem
);
router.delete(
  '/items/:itemId',
  validate(cartItemParamsSchema, 'params'),
  idempotency.cart,
  controller.removeItem
);
router.delete('/', idempotency.cart, controller.clear);

module.exports = router;
