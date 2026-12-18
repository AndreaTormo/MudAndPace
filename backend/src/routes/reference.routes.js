const express = require('express');
const controller = require('../controllers/reference.controller');
const authenticate = require('../middlewares/authenticate.middleware');
const authorize = require('../middlewares/authorize.middleware');
const validate = require('../middlewares/validate.middleware');
const {
  listCategoryQuerySchema,
  listHostQuerySchema,
  listLocationQuerySchema,
  referenceIdParamsSchema,
  createCategorySchema,
  updateCategorySchema,
  createHostSchema,
  updateHostSchema,
  createLocationSchema,
  updateLocationSchema
} = require('../validators/reference.validator');

const kind = (value) => (req, res, next) => {
  res.locals.referenceKind = value;
  next();
};

const router = express.Router();

router.use(authenticate);

router.get('/categories', validate(listCategoryQuerySchema, 'query'), controller.listCategories);
router.get('/locations', validate(listLocationQuerySchema, 'query'), controller.listLocations);
router.get('/hosts', validate(listHostQuerySchema, 'query'), controller.listHosts);

router.get('/categories/admin', authorize(), kind('categories'), controller.listAdmin);
router.get('/hosts/admin', authorize(), kind('hosts'), controller.listAdmin);
router.get('/locations/admin', authorize(), kind('locations'), controller.listAdmin);

router.post('/categories', authorize(), kind('categories'), validate(createCategorySchema), controller.create);
router.patch('/categories/:id', authorize(), kind('categories'), validate(referenceIdParamsSchema, 'params'), validate(updateCategorySchema), controller.update);
router.delete('/categories/:id', authorize(), kind('categories'), validate(referenceIdParamsSchema, 'params'), controller.remove);
router.patch('/categories/:id/restore', authorize(), kind('categories'), validate(referenceIdParamsSchema, 'params'), controller.restore);

router.post('/hosts', authorize(), kind('hosts'), validate(createHostSchema), controller.create);
router.patch('/hosts/:id', authorize(), kind('hosts'), validate(referenceIdParamsSchema, 'params'), validate(updateHostSchema), controller.update);
router.delete('/hosts/:id', authorize(), kind('hosts'), validate(referenceIdParamsSchema, 'params'), controller.remove);
router.patch('/hosts/:id/restore', authorize(), kind('hosts'), validate(referenceIdParamsSchema, 'params'), controller.restore);

router.post('/locations', authorize(), kind('locations'), validate(createLocationSchema), controller.create);
router.patch('/locations/:id', authorize(), kind('locations'), validate(referenceIdParamsSchema, 'params'), validate(updateLocationSchema), controller.update);
router.delete('/locations/:id', authorize(), kind('locations'), validate(referenceIdParamsSchema, 'params'), controller.remove);
router.patch('/locations/:id/restore', authorize(), kind('locations'), validate(referenceIdParamsSchema, 'params'), controller.restore);

module.exports = router;
