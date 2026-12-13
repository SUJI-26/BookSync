
import mongoose from 'mongoose'

import {
  randomBytes,
  createHash,
} from 'node:crypto'

import { Appointment } from '../models/Appointment.js'
import { SlotReservation } from '../models/SlotReservation.js'
import { IdempotencyKey } from '../models/IdempotencyKey.js'
import { SchedulingGuard } from '../models/SchedulingGuard.js'

import { User } from '../models/User.js'
import { Membership } from '../models/Membership.js'
import { StaffProfile } from '../models/StaffProfile.js'

import { ApiError } from '../utils/ApiError.js'

import {
  localDateKey,
  generateAvailableSlots,
  getTimeBlocks,
} from '../utils/scheduling.js'

import {
  loadSchedulingContext,
} from './availability.service.js'

export function appointmentView(appointment) {
  return {
    id: String(appointment._id),
    bookingReference: appointment.bookingReference,
    businessId: String(appointment.businessId),
    customerId: String(appointment.customerId),
    staffId: String(appointment.staffId),
    serviceId: String(appointment.serviceId),
    serviceName: appointment.serviceName,
    durationMinutes: appointment.durationMinutes,
    priceMinor: appointment.priceMinor,
    startAt: new Date(appointment.startAt).toISOString(),
    endAt: new Date(appointment.endAt).toISOString(),
    status: appointment.status,
    source: appointment.source,
  }
}

function createBookingReference() {
  return `BS-${randomBytes(8)
    .toString('hex')
    .toUpperCase()}`
}

function hashRequest(input, customerId) {
  return createHash('sha256')
    .update(JSON.stringify([
      input.serviceId,
      input.staffId,
      customerId,
      input.startAt.toISOString(),
    ]))
    .digest('hex')
}

export async function createAppointment({
  businessId,
  userId,
  input,
  idempotencyKey,
}) {
  const customerId = String(
    input.customerId || userId
  )

  const requestHash = hashRequest(
    input,
    customerId
  )

  const idempotencyFilter = {
    businessId,
    userId,
    operation: 'CREATE_APPOINTMENT',
    key: idempotencyKey,
  }

  try {
    return await mongoose.connection.transaction(
      async session => {
        // All scheduling mutations acquire this guard first.
        const guard = await SchedulingGuard.updateOne(
          { businessId },
          { $inc: { version: 1 } },
          { session }
        )

        if (!guard.matchedCount) {
          throw ApiError.notFound(
            'Business not found'
          )
        }

        const actor = await User.exists({
          _id: userId,
          isActive: true,
        }).session(session)

        if (!actor) {
          throw ApiError.unauthorized()
        }

        // Only business admins can book for another user.
        if (customerId !== String(userId)) {
          const admin = await Membership.exists({
            businessId,
            userId,
            role: 'BUSINESS_ADMIN',
            isActive: true,
          }).session(session)

          if (!admin) {
            throw ApiError.forbidden(
              'You cannot book for another customer'
            )
          }
        }

        // Return the original result for a safe retry.
        const previous = await IdempotencyKey.findOne(
          idempotencyFilter
        ).session(session).lean()

        if (previous) {
          if (previous.requestHash !== requestHash) {
            throw ApiError.conflict(
              'Idempotency key was used for another request',
              'IDEMPOTENCY_KEY_REUSED'
            )
          }

          return previous.response
        }

        const customer = await User.exists({
          _id: customerId,
          isActive: true,
        }).session(session)

        if (!customer) {
          throw ApiError.notFound(
            'Active customer not found'
          )
        }

        const now = new Date()

        const date = localDateKey(
          input.startAt
        )

        const context = await loadSchedulingContext({
          businessId,
          serviceId: input.serviceId,
          staffId: input.staffId,
          date,
          session,
        })

        const availableSlots = generateAvailableSlots({
          date,
          ...context,
          now,
        })

        const selectedSlot = availableSlots.find(
          slot =>
            slot.startAt === input.startAt.toISOString()
        )

        if (!selectedSlot) {
          throw ApiError.conflict(
            'The selected appointment slot is unavailable',
            'SLOT_UNAVAILABLE'
          )
        }

        const startAt = new Date(
          selectedSlot.startAt
        )

        const endAt = new Date(
          selectedSlot.endAt
        )

        // Prevent overlapping customer appointments
        // within the same business.
        const customerConflict = await Appointment.exists({
          businessId,
          customerId,
          status: 'CONFIRMED',

          startAt: { $lt: endAt },

          endAt: { $gt: startAt },
        }).session(session)

        if (customerConflict) {
          throw ApiError.conflict(
            'Customer already has an overlapping appointment',
            'CUSTOMER_SCHEDULE_CONFLICT'
          )
        }

        const [appointment] = await Appointment.create(
          [{
            businessId,
            customerId,
            staffId: context.staff._id,
            serviceId: context.service._id,
            bookingReference: createBookingReference(),
            startAt,
            endAt,
            durationMinutes:
              context.service.durationMinutes,
            serviceName: context.service.name,
            priceMinor: context.service.priceMinor,
            status: 'CONFIRMED',
            source: 'DIRECT',
          }],
          { session }
        )

        const blocks = getTimeBlocks(
          startAt,
          endAt
        )

        await SlotReservation.insertMany(
          blocks.map(blockStart => ({
            businessId,
            staffId: context.staff._id,
            blockStart,
            reservationType: 'BOOKING',
            appointmentId: appointment._id,
          })),
          {
            session,
            ordered: true,
          }
        )

        const response = appointmentView(
          appointment
        )

        await IdempotencyKey.create(
          [{
            ...idempotencyFilter,
            requestHash,
            response,
          }],
          { session }
        )

        return response
      }
    )
  } catch (error) {
    if (
      error.code === 11000 &&
      error.keyPattern?.blockStart
    ) {
      throw ApiError.conflict(
        'The selected appointment slot is unavailable',
        'SLOT_UNAVAILABLE'
      )
    }

    throw error
  }
}

function applyListFilters(filter, input) {
  if (input.status) {
    filter.status = input.status
  }

  if (input.staffId) {
    if (
      filter.staffId &&
      String(filter.staffId) !== String(input.staffId)
    ) {
      throw ApiError.forbidden()
    }

    filter.staffId = input.staffId
  }

  return filter
}

async function paginateAppointments(filter, input) {
  const { page, limit } = input

  const [appointments, total] = await Promise.all([
    Appointment.find(filter)
      .sort({ startAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    Appointment.countDocuments(filter),
  ])

  return {
    data: appointments.map(appointmentView),

    pagination: {
      page,
      limit,
      total,
    },
  }
}

export async function listMyAppointments(
  userId,
  input
) {
  const filter = applyListFilters(
    { customerId: userId },
    input
  )

  return paginateAppointments(filter, input)
}

export async function listBusinessAppointments(
  tenant,
  input
) {
  const filter = {
    businessId: tenant.businessId,
  }

  if (tenant.role === 'STAFF') {
    const profile = await StaffProfile.findOne({
      businessId: tenant.businessId,
      userId: tenant.userId,
      isActive: true,
    }).lean()

    if (!profile) {
      throw ApiError.forbidden()
    }

    filter.staffId = profile._id
  }

  return paginateAppointments(
    applyListFilters(filter, input),
    input
  )
}

export async function getAppointmentDetails({
  businessId,
  appointmentId,
  userId,
}) {
  const appointment = await Appointment.findOne({
    _id: appointmentId,
    businessId,
  }).lean()

  if (!appointment) {
    throw ApiError.notFound(
      'Appointment not found'
    )
  }

  // Customers can view their own bookings.
  if (String(appointment.customerId) === String(userId)) {
    return appointmentView(appointment)
  }

  const membership = await Membership.findOne({
    businessId,
    userId,
    isActive: true,
  }).lean()

  if (membership?.role === 'BUSINESS_ADMIN') {
    return appointmentView(appointment)
  }

  if (membership?.role === 'STAFF') {
    const assignedStaff = await StaffProfile.exists({
      _id: appointment.staffId,
      businessId,
      userId,
      isActive: true,
    })

    if (assignedStaff) {
      return appointmentView(appointment)
    }
  }

  throw ApiError.notFound(
    'Appointment not found'
  )
}
