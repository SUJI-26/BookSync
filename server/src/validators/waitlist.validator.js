import { z } from 'zod'

import {
  objectIdSchema,
} from './business.validator.js'

import {
  localDateKey,
} from '../utils/scheduling.js'

const timestampSchema = z.iso.datetime({
  offset: true,
})
  .transform(value => new Date(value))
  .refine(
    value =>
      Number.isFinite(value.getTime()) &&
      value.getTime() % 900000 === 0,
    'Time must align to 15-minute intervals'
  )

export const joinWaitlistSchema = z.object({
  serviceId: objectIdSchema,

  staffId: objectIdSchema
    .nullable()
    .optional(),

  earliestStartAt: timestampSchema,

  latestStartAt: timestampSchema,
})
  .strict()
  .refine(
    value =>
      value.latestStartAt >= value.earliestStartAt,
    'Invalid time range'
  )
  .refine(
    value =>
      localDateKey(value.earliestStartAt) ===
      localDateKey(value.latestStartAt),
    'Time range must belong to the same local date'
  )

export const waitlistParamsSchema = z.object({
  businessId: objectIdSchema,
  id: objectIdSchema,
}).strict()