import { z } from 'zod'

import {
  objectIdSchema,
} from './business.validator.js'

import {
  EVENTS,
} from '../utils/eventTypes.js'

import {
  isValidAnalyticsRange,
} from '../utils/analytics.js'

const paginationFields = {
  page: z.coerce.number()
    .int()
    .min(1)
    .max(1000)
    .default(1),

  limit: z.coerce.number()
    .int()
    .min(1)
    .max(100)
    .default(20),
}

export const notificationQuerySchema = z.object({
  ...paginationFields,

  unread: z.enum(['true', 'false'])
    .default('false')
    .transform(value => value === 'true'),
}).strict()

export const notificationParamsSchema = z.object({
  id: objectIdSchema,
}).strict()

export const activityQuerySchema = z.object({
  ...paginationFields,

  action: z.string()
    .refine(
      value => Object.hasOwn(EVENTS, value),
      'Invalid activity action'
    )
    .optional(),
}).strict()

export const analyticsQuerySchema = z.object({
  from: z.string(),
  to: z.string(),
})
  .strict()
  .refine(
    value =>
      isValidAnalyticsRange(
        value.from,
        value.to
      ),
    'Provide a valid date range of at most 90 days'
  )