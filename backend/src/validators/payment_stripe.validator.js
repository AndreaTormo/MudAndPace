const { z } = require('zod');
const { objectIdSchema } = require('./departure.validator');

const orderIdParamsSchema = z
  .object({
    orderId: objectIdSchema
  })
  .strict();

module.exports = {
  orderIdParamsSchema
};
