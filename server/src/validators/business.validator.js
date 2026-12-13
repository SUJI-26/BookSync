
import { z } from 'zod'

import {
  BUSINESS_CATEGORIES,
} from '../constants/business.js'

export const objectIdSchema = z.string()
  .regex(/^[a-fA-F0-9]{24}$/)

export const businessParamsSchema = z.object({
  businessId: objectIdSchema,
}).strict()

const timeSchema = z.string()
  .regex(/^([01][0-9]|2[0-3]):(00|15|30|45)$/)

const closeTimeSchema = z.union([
  timeSchema,
  z.literal('24:00'),
])

const operatingHourSchema = z.object({
  day: z.number().int().min(0).max(6),
  isOpen: z.boolean(),
  open: timeSchema,
  close: closeTimeSchema,
})
  .strict()
  .refine(
    value => !value.isOpen || value.open < value.close,
    'Closing time must be after opening time'
  )

export const operatingHoursSchema = z.array(
  operatingHourSchema
)
  .length(7)
  .refine(
    values =>
      new Set(values.map(item => item.day)).size === 7,
    'Each weekday must appear exactly once'
  )

const settingsSchema = z.object({
  bookingWindowDays:
    z.number().int().min(1).max(90).optional(),

  minBookingNoticeMinutes:
    z.number().int().min(0).max(1440).optional(),

  cancellationNoticeMinutes:
    z.number().int().min(0).max(10080).optional(),

  offerValidityMinutes:
    z.number().int().min(5).max(60).optional(),

  waitlistMinNoticeMinutes:
    z.number().int().min(0).max(1440).optional(),
}).strict()

const addressSchema = z.object({
  line1: z.string().trim().min(3).max(200),

  city: z.string().trim().min(2).max(100),

  state: z.string().trim().min(2).max(100),

  postalCode: z.string().regex(/^[1-9][0-9]{5}$/),
}).strict()

export const createBusinessSchema = z.object({
  name: z.string().trim().min(2).max(100),

  slug: z.string().min(3).max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),

  category: z.enum(BUSINESS_CATEGORIES),

  description: z.string().trim()
    .max(1000).default(''),

  address: addressSchema,

  operatingHours: operatingHoursSchema.optional(),
}).strict()

export const updateBusinessSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),

  category: z.enum(BUSINESS_CATEGORIES).optional(),

  description: z.string().trim()
    .max(1000).optional(),

  address: addressSchema.optional(),

  operatingHours: operatingHoursSchema.optional(),

  settings: settingsSchema.optional(),
})
  .strict()
  .refine(
    value => Object.keys(value).length > 0,
    'Provide at least one field'
  )

export const listBusinessesSchema = z.object({
  page: z.coerce.number().int()
    .min(1).max(1000).default(1),

  limit: z.coerce.number().int()
    .min(1).max(50).default(10),

  search: z.string().trim().max(80).optional(),

  category: z.enum(BUSINESS_CATEGORIES).optional(),
}).strict()

export const addStaffMembershipSchema = z.object({
  email: z.email()
    .max(254)
    .transform(value => value.toLowerCase()),
}).strict()
