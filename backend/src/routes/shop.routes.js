const express = require('express');
const controller = require('../controllers/shop.controller');
const validate = require('../middlewares/validate.middleware');
const { shopListQuerySchema, shopSlugParamsSchema } = require('../validators/shop.validator');

const router = express.Router();

router.get('/events', validate(shopListQuerySchema, 'query'), controller.getEvents);
router.get(
  '/events/:slug/departures',
  validate(shopSlugParamsSchema, 'params'),
  controller.getDeparturesByEventSlug
);
router.get('/events/:slug', validate(shopSlugParamsSchema, 'params'), controller.getEventBySlug);

router.get('/categories', controller.getCategories);
router.get('/hosts', controller.getHosts);
router.get('/locations', controller.getLocations);

module.exports = router;
