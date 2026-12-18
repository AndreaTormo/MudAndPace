const { z } = require('zod');
const { profileFields } = require('./profile.validator');
const { passwordSchema } = require('./password.validator');

const emailSchema = z.string().trim().toLowerCase().email('Email inválido').max(254);

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'El nombre es obligatorio').max(120),
    email: emailSchema,
    password: passwordSchema,
    ...profileFields
  })
  .strict();

const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, 'La contraseña es obligatoria').max(72)
  })
  .strict();

const codeSchema = z.string().regex(/^\d{6}$/, 'El código debe tener 6 dígitos');

const forgotPasswordSchema = z
  .object({
    email: emailSchema
  })
  .strict();

const resetPasswordSchema = z
  .object({
    email: emailSchema,
    code: codeSchema,
    password: passwordSchema
  })
  .strict();

const verifyLoginOtpSchema = z
  .object({
    challengeToken: z
      .string()
      .trim()
      .min(32, 'El identificador de verificación no es válido')
      .max(256),
    code: codeSchema
  })
  .strict();

module.exports = {
  emailSchema,
  passwordSchema,
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyLoginOtpSchema
};
