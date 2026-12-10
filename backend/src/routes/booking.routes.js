const express = require('express');
const controller = require('../controllers/booking.controller');
const authenticate = require('../middlewares/authenticate.middleware');
const validate = require('../middlewares/validate.middleware');
const { bookingIdParamsSchema, bookingListQuerySchema } = require('../validators/booking.validator');

const router = express.Router();

router.use(authenticate);
router.get('/', validate(bookingListQuerySchema, 'query'), controller.listMine);
router.get('/:id', validate(bookingIdParamsSchema, 'params'), controller.getById);

module.exports = router;
