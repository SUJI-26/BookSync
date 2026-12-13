
import { z } from 'zod'

const emailSchema = z.email()
  .max(254)
  .transform(value => value.toLowerCase())

const passwordSchema = z.string()
  .min(12)
  .refine(
    value => Buffer.byteLength(value, 'utf8') <= 72,
    'Password must not exceed 72 bytes'
  )

export const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(80),

  email: emailSchema,

  password: passwordSchema,
}).strict()

export const loginSchema = z.object({
  email: emailSchema,

  password: z.string().min(1).refine(
    value => Buffer.byteLength(value, 'utf8') <= 72,
    'Invalid password length'
  ),
}).strict()

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(80).optional(),

  phone: z.string().trim()
    .regex(/^\+?[0-9 ()-]{7,20}$/)
    .or(z.literal(''))
    .optional(),
})
  .strict()
  .refine(
    value => Object.keys(value).length > 0,
    'Provide at least one field'
  )
