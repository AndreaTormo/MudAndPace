const express = require('express');
const controller = require('../controllers/booking.controller');
const authenticate = require('../middlewares/authenticate.middleware');
const authorize = require('../middlewares/authorize.middleware');
const validate = require('../middlewares/validate.middleware');
const { bookingListQuerySchema, adminOrderListQuerySchema } = require('../validators/booking.validator');
const { orderIdParamsSchema } = require('../validators/payment_stripe.validator');

const router = express.Router();

router.use(authenticate, authorize());
router.get('/bookings', validate(bookingListQuerySchema, 'query'), controller.listAdmin);
router.post('/bookings/expire', controller.expireOverdue);
router.get('/orders', validate(adminOrderListQuerySchema, 'query'), controller.listAdminOrders);
router.get('/tickets', validate(adminOrderListQuerySchema, 'query'), controller.listAdminTickets);
router.get('/payments', validate(adminOrderListQuerySchema, 'query'), controller.listAdminPayments);
router.get('/summary', controller.adminSummary);
router.post('/orders/:orderId/cancel', validate(orderIdParamsSchema, 'params'), controller.cancelAdminOrder);

module.exports = router;
