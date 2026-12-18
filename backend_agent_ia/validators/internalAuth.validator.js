const { z } = require('zod');

const emailSchema = z.string().trim().toLowerCase().email('Email inválido').max(254);

const passwordSchema = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .max(72, 'La contraseña no puede superar los 72 caracteres')
  .regex(/[a-z]/, 'La contraseña debe incluir una minúscula')
  .regex(/[A-Z]/, 'La contraseña debe incluir una mayúscula')
  .regex(/\d/, 'La contraseña debe incluir un número');

const codeSchema = z.string().regex(/^\d{6}$/, 'El código debe tener 6 dígitos');

const userIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'ID de usuario inválido');

const welcomeSchema = z
  .object({
    userId: userIdSchema,
    name: z.string().trim().min(2).max(120),
    email: emailSchema
  })
  .strict();

const loginFailureSchema = z
  .object({
    email: emailSchema,
    ip: z.string().trim().max(64).optional(),
    userAgent: z.string().trim().max(300).optional()
  })
  .strict();

const loginSuccessSchema = z
  .object({
    email: emailSchema,
    ip: z.string().trim().max(64).optional()
  })
  .strict();

const verifyOtpSchema = z
  .object({
    challengeToken: z.string().trim().min(32, 'Challenge inválido').max(256),
    code: codeSchema,
    ip: z.string().trim().max(64).optional()
  })
  .strict();

const forgotSchema = z.object({ email: emailSchema }).strict();

const resetSchema = z
  .object({
    email: emailSchema,
    code: codeSchema,
    password: passwordSchema
  })
  .strict();

module.exports = {
  welcomeSchema,
  loginFailureSchema,
  loginSuccessSchema,
  verifyOtpSchema,
  forgotSchema,
  resetSchema
};
