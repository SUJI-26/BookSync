
import { z } from 'zod'

import {
  objectIdSchema,
} from './business.validator.js'

import {
  isValidDateKey,
} from '../utils/scheduling.js'

const idSchema = objectIdSchema.transform(
  value => value.toLowerCase()
)

export const availabilityQuerySchema = z.object({
  serviceId: idSchema,
  staffId: idSchema,

  date: z.string().refine(
    isValidDateKey,
    'Invalid calendar date'
  ),
}).strict()

export const createAppointmentSchema = z.object({
  serviceId: idSchema,

  staffId: idSchema,

  customerId: idSchema.optional(),

  startAt: z.iso.datetime({
    offset: true,
  })
    .transform(value => new Date(value))
    .refine(
      value =>
        Number.isFinite(value.getTime()) &&
        value.getTime() % 900000 === 0,
      'Start time must align to 15-minute intervals'
    ),
}).strict()

export const idempotencyKeySchema = z.string()
  .min(8)
  .max(128)
  .regex(/^[a-zA-Z0-9._-]+$/)

export const appointmentParamsSchema = z.object({
  businessId: idSchema,
  id: idSchema,
}).strict()

export const listAppointmentsSchema = z.object({
  page: z.coerce.number().int()
    .min(1).max(1000).default(1),

  limit: z.coerce.number().int()
    .min(1).max(50).default(10),

  status: z.enum([
    'CONFIRMED',
    'COMPLETED',
    'NO_SHOW',
    'CANCELLED',
    'RESCHEDULED',
  ]).optional(),

  staffId: idSchema.optional(),
}).strict()
