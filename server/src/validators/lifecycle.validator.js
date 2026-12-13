import { z } from 'zod'

import {
  objectIdSchema,
} from './business.validator.js'

export const cancelAppointmentSchema = z.object({
  reason: z.string()
    .trim()
    .max(250)
    .default(''),
}).strict()

export const rescheduleAppointmentSchema = z.object({
  staffId: objectIdSchema.transform(
    value => value.toLowerCase()
  ),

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

export const finalStatusSchema = z.object({
  status: z.enum([
    'COMPLETED',
    'NO_SHOW',
  ]),
}).strict()