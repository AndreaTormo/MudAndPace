const { z } = require('zod');
const { objectIdSchema } = require('./departure.validator');

const addCartItemSchema = z
  .object({
    departureId: objectIdSchema
  })
  .strict();

const updateCartItemSchema = z
  .object({
    quantity: z.coerce.number().int().min(1)
  })
  .strict();

const cartItemParamsSchema = z
  .object({
    itemId: objectIdSchema
  })
  .strict();

module.exports = {
  addCartItemSchema,
  updateCartItemSchema,
  cartItemParamsSchema
};
