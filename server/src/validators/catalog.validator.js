
import { z } from 'zod'

import {
  objectIdSchema,
  operatingHoursSchema,
} from './business.validator.js'

const durationSchema = z.number()
  .int()
  .min(15)
  .max(180)
  .refine(value => value % 15 === 0)

const serviceFields = {
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).default(''),
  category: z.string().trim().min(1).max(80).default('General'),
  durationMinutes: durationSchema,
  priceMinor: z.number().int().min(0).max(100000000),
}

export const createServiceSchema = z.object(
  serviceFields
).strict()

export const updateServiceSchema = z.object({
  name: serviceFields.name.optional(),
  description: z.string().trim().max(500).optional(),
  category: z.string().trim().min(1).max(80).optional(),
  durationMinutes: durationSchema.optional(),
  priceMinor: serviceFields.priceMinor.optional(),
})
  .strict()
  .refine(value => Object.keys(value).length > 0)

export const resourceParamsSchema = z.object({
  businessId: objectIdSchema,
  id: objectIdSchema,
}).strict()

export const blockParamsSchema = z.object({
  businessId: objectIdSchema,
  id: objectIdSchema,
  blockId: objectIdSchema,
}).strict()

const serviceIdsSchema = z.array(objectIdSchema)
  .min(1)
  .max(30)
  .refine(
    ids => new Set(ids).size === ids.length,
    'Duplicate service assignments'
  )

export const createStaffSchema = z.object({
  userId: objectIdSchema,
  designation: z.string().trim().min(2).max(100),
  serviceIds: serviceIdsSchema,
}).strict()

export const updateStaffSchema = z.object({
  designation: z.string().trim().min(2).max(100).optional(),
  serviceIds: serviceIdsSchema.optional(),
})
  .strict()
  .refine(value => Object.keys(value).length > 0)

const startTimeSchema = z.string()
  .regex(/^([01][0-9]|2[0-3]):(00|15|30|45)$/)

const endTimeSchema = z.union([
  startTimeSchema,
  z.literal('24:00'),
])

const breakSchema = z.object({
  day: z.number().int().min(0).max(6),
  start: startTimeSchema,
  end: endTimeSchema,
})
  .strict()
  .refine(value => value.start < value.end)

export const availabilitySchema = z.object({
  workingHours: operatingHoursSchema,
  breakTimes: z.array(breakSchema).max(35),
})
  .strict()
  .superRefine((value, ctx) => {
    for (const item of value.breakTimes) {
      const hours = value.workingHours.find(
        day => day.day === item.day
      )

      if (
        !hours?.isOpen ||
        item.start < hours.open ||
        item.end > hours.close
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['breakTimes'],
          message: 'Break must be within working hours',
        })
      }
    }

    const sorted = [...value.breakTimes].sort(
      (a, b) =>
        a.day - b.day ||
        a.start.localeCompare(b.start)
    )

    for (let i = 1; i < sorted.length; i++) {
      const previous = sorted[i - 1]
      const current = sorted[i]

      if (
        previous.day === current.day &&
        current.start < previous.end
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['breakTimes'],
          message: 'Break periods must not overlap',
        })
      }
    }
  })

const timestampSchema = z.iso.datetime({
  offset: true,
}).transform(value => new Date(value))

export const createBlockSchema = z.object({
  startAt: timestampSchema,
  endAt: timestampSchema,

  type: z.enum(['LEAVE', 'BREAK', 'BLOCK']),

  reason: z.string().trim().max(250).default(''),
})
  .strict()
  .refine(value => value.endAt > value.startAt, {
    message: 'End time must be after start time',
  })
  .refine(
    value =>
      value.startAt.getTime() % 900000 === 0 &&
      value.endAt.getTime() % 900000 === 0,
    {
      message: 'Time must align to 15-minute intervals',
    }
  )

export const listStaffSchema = z.object({
  serviceId: objectIdSchema.optional(),
}).strict()
