
import { Business } from '../models/Business.js'
import { Service } from '../models/Service.js'
import { StaffProfile } from '../models/StaffProfile.js'
import { Membership } from '../models/Membership.js'
import { User } from '../models/User.js'

import {
  AvailabilityException,
} from '../models/AvailabilityException.js'

import {
  SlotReservation,
} from '../models/SlotReservation.js'

import { ApiError } from '../utils/ApiError.js'

import {
  localDateTime,
  addDays,
  generateAvailableSlots,
} from '../utils/scheduling.js'

function useSession(query, session) {
  if (session) {
    query.session(session)
  }

  return query
}

export async function loadSchedulingContext({
  businessId,
  serviceId,
  staffId,
  date,
  session,
}) {
  const business = await useSession(
    Business.findOne({
      _id: businessId,
      isActive: true,
    }),
    session
  ).lean()

  if (!business) {
    throw ApiError.notFound('Business not found')
  }

  const service = await useSession(
    Service.findOne({
      _id: serviceId,
      businessId,
      isActive: true,
    }),
    session
  ).lean()

  if (!service) {
    throw ApiError.notFound('Service not found')
  }

  const staff = await useSession(
    StaffProfile.findOne({
      _id: staffId,
      businessId,
      serviceIds: serviceId,
      isActive: true,
    }),
    session
  ).lean()

  if (!staff) {
    throw ApiError.notFound(
      'Eligible staff member not found'
    )
  }

  const membership = await useSession(
    Membership.exists({
      businessId,
      userId: staff.userId,
      role: 'STAFF',
      isActive: true,
    }),
    session
  )

  const staffUser = await useSession(
    User.exists({
      _id: staff.userId,
      isActive: true,
    }),
    session
  )

  if (!membership || !staffUser) {
    throw ApiError.notFound(
      'Staff member is unavailable'
    )
  }

  const dayStart = localDateTime(date)

  const dayEnd = localDateTime(
    addDays(date, 1)
  )

  const exceptions = await useSession(
    AvailabilityException.find({
      businessId,
      staffId,
      startAt: { $lt: dayEnd },
      endAt: { $gt: dayStart },
    }),
    session
  ).lean()

  const reservations = await useSession(
    SlotReservation.find({
      businessId,
      staffId,
      blockStart: {
        $gte: dayStart,
        $lt: dayEnd,
      },
    }),
    session
  ).lean()

  return {
    business,
    service,
    staff,
    exceptions,
    reservations,
  }
}

export async function getAvailability(
  businessId,
  input
) {
  const context = await loadSchedulingContext({
    businessId,
    ...input,
  })

  const slots = generateAvailableSlots({
    date: input.date,
    ...context,
    now: new Date(),
  })

  return {
    businessId,
    serviceId: input.serviceId,
    staffId: input.staffId,
    date: input.date,
    timezone: context.business.timezone,
    durationMinutes: context.service.durationMinutes,
    priceMinor: context.service.priceMinor,
    slots,
  }
}
