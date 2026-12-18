const { z } = require('zod');

const MAX_MESSAGE_LENGTH = 1000;
const MAX_HISTORY_ITEMS = 10;
const MAX_HISTORY_LENGTH = 6000;

const historyItemSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH)
}).strict();

const chatSchema = z
  .object({
    message: z
      .string()
      .trim()
      .min(1, 'El mensaje es obligatorio')
      .max(MAX_MESSAGE_LENGTH, `El mensaje no puede superar los ${MAX_MESSAGE_LENGTH} caracteres`),
    history: z.array(historyItemSchema).max(MAX_HISTORY_ITEMS).optional()
  })
  .strict()
  .superRefine((value, ctx) => {
    const total = (value.history ?? []).reduce((sum, item) => sum + item.content.length, 0);
    if (total > MAX_HISTORY_LENGTH) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['history'],
        message: `El historial no puede superar los ${MAX_HISTORY_LENGTH} caracteres en total`
      });
    }
  });

module.exports = { chatSchema, MAX_MESSAGE_LENGTH, MAX_HISTORY_ITEMS, MAX_HISTORY_LENGTH };
