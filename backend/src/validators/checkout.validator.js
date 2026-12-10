const { z } = require('zod');
const { objectIdSchema } = require('./departure.validator');
const { isValidDocumentId, normalizeDocumentId } = require('../utils/documentId.util');

const participantSchema = z
  .object({
    departureId: objectIdSchema,
    firstName: z.string().trim().min(1, 'El nombre es obligatorio').max(80),
    lastName: z.string().trim().min(1, 'Los apellidos son obligatorios').max(80),
    documentId: z
      .string()
      .trim()
      .min(3, 'El documento es obligatorio')
      .max(40)
      .transform(normalizeDocumentId)
      .refine(isValidDocumentId, {
        message: 'Introduce un DNI/NIE válido o un pasaporte alfanumérico de 5 a 20 caracteres.'
      }),
    birthDate: z.union([z.coerce.date(), z.literal(''), z.null()]).optional(),
    email: z
      .string()
      .trim()
      .min(1, 'El email es obligatorio para recibir el dorsal')
      .email('Email inválido')
      .max(254),
    phone: z.string().trim().max(40).optional()
  })
  .strict();

const checkoutSchema = z
  .object({
    method: z.literal('stripe').optional(),
    participants: z.array(participantSchema).min(1).max(500)
  })
  .strict();

const checkoutConfirmSchema = z
  .object({
    orderId: objectIdSchema
  })
  .strict();

module.exports = { checkoutSchema, checkoutConfirmSchema, participantSchema };
