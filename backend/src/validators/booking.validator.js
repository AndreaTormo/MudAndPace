const { z } = require('zod');
const { objectIdSchema } = require('./departure.validator');
const { stringParam } = require('./query.validator');

const bookingStatusSchema = z.enum(['pending_payment', 'confirmed', 'expired', 'cancelled']);

const bookingIdParamsSchema = z
  .object({
    id: objectIdSchema
  })
  .strict();

const bookingListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(10),
    status: stringParam(bookingStatusSchema),
    search: stringParam(z.string().trim().min(1).max(120)),
    sort: z.enum(['asc', 'desc']).default('desc')
  })
  .strict();

const adminOrderListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(10),
    status: stringParam(z.string().trim().min(1).max(40)),
    method: stringParam(z.enum(['stripe', 'paypal', 'google_pay', 'simulated'])),
    search: stringParam(z.string().trim().min(1).max(120)),
    sort: z.enum(['asc', 'desc']).default('desc')
  })
  .strict();

module.exports = {
  bookingStatusSchema,
  bookingIdParamsSchema,
  bookingListQuerySchema,
  adminOrderListQuerySchema
};
