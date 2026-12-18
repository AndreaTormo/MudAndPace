const { z } = require('zod');
const { booleanParam, stringParam } = require('./query.validator');
const { slugSchema } = require('./event.validator');

const statusSchema = stringParam(z.enum(['active', 'inactive', 'all']));

const listCategoryQuerySchema = z.object({
  search: stringParam(z.string().trim().min(1).max(120)),
  slug: stringParam(slugSchema),
  status: statusSchema,
  isActive: booleanParam,
  is_active: booleanParam
}).strict();

const listHostQuerySchema = z.object({
  search: stringParam(z.string().trim().min(1).max(120)),
  slug: stringParam(slugSchema),
  status: statusSchema,
  isActive: booleanParam,
  is_active: booleanParam
}).strict();

const listLocationQuerySchema = z.object({
  search: stringParam(z.string().trim().min(1).max(120)),
  slug: stringParam(slugSchema),
  city: stringParam(z.string().trim().min(1).max(120)),
  country: stringParam(z.string().trim().min(1).max(120)),
  status: statusSchema,
  isActive: booleanParam,
  is_active: booleanParam
}).strict();

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'ID de referencia inválido');
const referenceIdParamsSchema = z.object({ id: objectIdSchema }).strict();

const referenceStatusSchema = z.enum(['active', 'inactive']);
const optionalText = (max) => z.string().trim().max(max).optional();
const coordinatesSchema = z
  .tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)])
  .nullable()
  .optional();

const categoryFields = {
  name: z.string().trim().min(2).max(80),
  slug: slugSchema.optional(),
  description: optionalText(1000),
  imageUrl: optionalText(500),
  status: referenceStatusSchema.optional(),
  isActive: z.boolean().optional()
};

const hostFields = {
  name: z.string().trim().min(3).max(120),
  slug: slugSchema.optional(),
  description: optionalText(3000),
  contactEmail: z.union([z.string().trim().email().max(254), z.literal('')]).optional(),
  website: optionalText(500),
  imageUrl: optionalText(500),
  status: referenceStatusSchema.optional(),
  isActive: z.boolean().optional()
};

const locationFields = {
  name: z.string().trim().min(2).max(120),
  slug: slugSchema.optional(),
  city: optionalText(120),
  country: optionalText(120),
  coordinates: coordinatesSchema,
  imageUrl: optionalText(500),
  status: referenceStatusSchema.optional(),
  isActive: z.boolean().optional()
};

const createCategorySchema = z.object(categoryFields).strict();
const updateCategorySchema = z.object(categoryFields).partial().strict();
const createHostSchema = z.object(hostFields).strict();
const updateHostSchema = z.object(hostFields).partial().strict();
const createLocationSchema = z.object(locationFields).strict();
const updateLocationSchema = z.object(locationFields).partial().strict();

module.exports = {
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
};
