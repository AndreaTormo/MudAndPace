const express = require('express');
const controller = require('../controllers/checkout.controller');
const authenticate = require('../middlewares/authenticate.middleware');
const authorize = require('../middlewares/authorize.middleware');
const validate = require('../middlewares/validate.middleware');
const idempotency = require('../middlewares/idempotency.middleware');
const { checkoutSchema } = require('../validators/checkout.validator');
const { orderIdParamsSchema } = require('../validators/payment_stripe.validator');

const router = express.Router();

router.use(authenticate, authorize.userOnly);
router.post('/', validate(checkoutSchema, 'body'), idempotency.checkout, controller.create);
router.post('/:orderId/cancel', validate(orderIdParamsSchema, 'params'), controller.cancel);

module.exports = router;
