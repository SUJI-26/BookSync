
import mongoose from 'mongoose'
import { randomBytes, createHash } from 'node:crypto'

import { Appointment } from '../models/Appointment.js'
import { SlotReservation } from '../models/SlotReservation.js'
import { IdempotencyKey } from '../models/IdempotencyKey.js'
import { SchedulingGuard } from '../models/SchedulingGuard.js'

import { Business } from '../models/Business.js'
import { User } from '../models/User.js'
import { Membership } from '../models/Membership.js'
import { StaffProfile } from '../models/StaffProfile.js'

import { ApiError } from '../utils/ApiError.js'

import {
  localDateKey,
  getTimeBlocks,
  generateAvailableSlots,
} from '../utils/scheduling.js'

import {
  loadSchedulingContext,
} from './availability.service.js'

import { recordEvent } from './event.service.js'
import { EVENTS } from '../utils/eventTypes.js'

// ==========================================
// APPOINTMENT RESPONSE UTILITY
// ==========================================

export function appointmentView(appointment) {
  return {
    id: String(appointment._id),

    bookingReference:
      appointment.bookingReference,

    businessId:
      String(appointment.businessId),

    customerId:
      String(appointment.customerId),

    staffId:
      String(appointment.staffId),

    serviceId:
      String(appointment.serviceId),

    serviceName:
      appointment.serviceName,

    durationMinutes:
      appointment.durationMinutes,

    priceMinor:
      appointment.priceMinor,

    startAt:
      new Date(appointment.startAt).toISOString(),

    endAt:
      new Date(appointment.endAt).toISOString(),

    status: appointment.status,

    source: appointment.source,
  }
}

// ==========================================
// IDEMPOTENCY UTILITIES
// ==========================================

function requestHash(payload) {
  return createHash('sha256')
    .update(JSON.stringify(payload))
    .digest('hex')
}

async function getReplay(
  filter,
  hash,
  session
) {
  const previous = await IdempotencyKey.findOne(
    filter
  )
    .session(session)
    .lean()

  if (!previous) {
    return null
  }

  if (previous.requestHash !== hash) {
    throw ApiError.conflict(
      'Idempotency key was used for another request',
      'IDEMPOTENCY_KEY_REUSED'
    )
  }

  return previous.response
}

async function saveReplay(
  filter,
  hash,
  response,
  session
) {
  await IdempotencyKey.create(
    [{
      ...filter,
      requestHash: hash,
      response,
    }],
    { session }
  )
}

// ==========================================
// CREATE APPOINTMENT
// ==========================================

export async function createAppointment({
  businessId,
  userId,
  input,
  idempotencyKey,
}) {
  try {
    return await mongoose.connection.transaction(
      async session => {

        // ======================================
        // 1. ACQUIRE BUSINESS SCHEDULING GUARD
        // ======================================

        const guard = await SchedulingGuard.updateOne(
          { businessId },

          {
            $inc: {
              version: 1,
            },
          },

          { session }
        )

        if (!guard.matchedCount) {
          throw ApiError.notFound(
            'Business not found'
          )
        }

        // ======================================
        // 2. VERIFY ACTIVE BUSINESS
        // ======================================

        const business = await Business.findOne({
          _id: businessId,
          isActive: true,
        }).session(session)

        if (!business) {
          throw ApiError.notFound(
            'Business not found'
          )
        }

        // ======================================
        // 3. VERIFY AUTHENTICATED USER
        // ======================================

        const actor = await User.exists({
          _id: userId,
          isActive: true,
        }).session(session)

        if (!actor) {
          throw ApiError.unauthorized()
        }

        const customerId =
          String(input.customerId || userId)

        const serviceId = input.serviceId
        const staffId = input.staffId
        const startAt = new Date(input.startAt)

        // ======================================
        // 4. ADMIN BOOKING ON BEHALF OF CUSTOMER
        // ======================================

        if (
          customerId.toLowerCase() !==
          String(userId).toLowerCase()
        ) {
          const membership = await Membership.exists({
            businessId,
            userId,
            role: 'BUSINESS_ADMIN',
            isActive: true,
          }).session(session)

          if (!membership) {
            throw ApiError.forbidden(
              'Only administrators can book for another customer'
            )
          }
        }

        // ======================================
        // 5. IDEMPOTENCY CHECK
        // ======================================

        const filter = {
          businessId,
          userId,

          operation: 'CREATE_APPOINTMENT',

          key: idempotencyKey,
        }

        const hash = requestHash([
          serviceId,
          staffId,
          customerId,
          startAt.toISOString(),
        ])

        const replay = await getReplay(
          filter,
          hash,
          session
        )

        // Return the original booking without
        // generating duplicate notifications.

        if (replay) {
          return replay
        }

        // ======================================
        // 6. VERIFY CUSTOMER
        // ======================================

        const customer = await User.exists({
          _id: customerId,
          isActive: true,
        }).session(session)

        if (!customer) {
          throw ApiError.notFound(
            'Customer not found'
          )
        }

        // ======================================
        // 7. LOAD SCHEDULING CONTEXT
        // ======================================

        const date = localDateKey(startAt)

        const context = await loadSchedulingContext({
          businessId,
          serviceId,
          staffId,
          date,
          session,
        })

        // ======================================
        // 8. GENERATE AVAILABLE SLOTS
        // ======================================

        const slots = generateAvailableSlots({
          ...context,

          date,

          now: new Date(),
        })

        const selectedSlot = slots.find(
          slot =>
            slot.startAt === startAt.toISOString()
        )

        if (!selectedSlot) {
          throw ApiError.conflict(
            'Selected appointment slot is unavailable',
            'SLOT_UNAVAILABLE'
          )
        }

        const endAt = new Date(
          selectedSlot.endAt
        )

        // ======================================
        // 9. CUSTOMER OVERLAP PROTECTION
        // ======================================

        const customerConflict =
          await Appointment.exists({
            businessId,
            customerId,

            status: 'CONFIRMED',

            startAt: {
              $lt: endAt,
            },

            endAt: {
              $gt: startAt,
            },
          }).session(session)

        if (customerConflict) {
          throw ApiError.conflict(
            'Customer has an overlapping appointment',
            'CUSTOMER_SCHEDULE_CONFLICT'
          )
        }

        // ======================================
        // 10. CREATE APPOINTMENT
        // ======================================

        const [appointment] =
          await Appointment.create(
            [{
              businessId,
              customerId,

              staffId: context.staff._id,
              serviceId: context.service._id,

              bookingReference:
                `BS-${randomBytes(8)
                  .toString('hex')
                  .toUpperCase()}`,

              startAt,
              endAt,

              durationMinutes:
                context.service.durationMinutes,

              serviceName:
                context.service.name,

              priceMinor:
                context.service.priceMinor,

              status: 'CONFIRMED',

              source: 'DIRECT',
            }],
            { session }
          )

        // ======================================
        // 11. RESERVE ALL TIME BLOCKS
        // ======================================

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

        // ======================================
        // 12. SESSION 9: NOTIFICATION + ACTIVITY
        // ======================================

        await recordEvent({
          businessId: appointment.businessId,

          actorId: userId,

          recipientId:
            appointment.customerId,

          action: EVENTS.APPOINTMENT_CREATED,

          entityType: 'APPOINTMENT',

          entityId: appointment._id,

          session,
        })

        // ======================================
        // 13. GENERATE RESPONSE
        // ======================================

        const response = appointmentView(
          appointment
        )

        // ======================================
        // 14. SAVE IDEMPOTENCY RESPONSE
        // ======================================

        await saveReplay(
          filter,
          hash,
          response,
          session
        )

        return response
      }
    )

  } catch (error) {
    // MongoDB unique index prevents
    // duplicate staff reservation blocks.

    if (
      error.code === 11000 &&
      error.keyPattern?.blockStart
    ) {
      throw ApiError.conflict(
        'Selected appointment slot is unavailable',
        'SLOT_UNAVAILABLE'
      )
    }

    throw error
  }
}

// ==========================================
// PAGINATED APPOINTMENT QUERY
// ==========================================

async function paginateAppointments(
  filter,
  input
) {
  const {
    page = 1,
    limit = 10,
  } = input

  const skip = (page - 1) * limit

  const [appointments, total] =
    await Promise.all([
      Appointment.find(filter)

        .sort({
          startAt: -1,
          _id: -1,
        })

        .skip(skip)
        .limit(limit)
        .lean(),

      Appointment.countDocuments(filter),
    ])

  return {
    data: appointments.map(
      appointmentView
    ),

    pagination: {
      page,
      limit,
      total,
    },
  }
}

// ==========================================
// CUSTOMER APPOINTMENT HISTORY
// ==========================================

export async function listMyAppointments(
  userId,
  input
) {
  const filter = {
    customerId: userId,
  }

  if (input.status) {
    filter.status = input.status
  }

  if (input.staffId) {
    filter.staffId = input.staffId
  }

  return paginateAppointments(
    filter,
    input
  )
}

// ==========================================
// BUSINESS APPOINTMENTS
// ==========================================

export async function listBusinessAppointments(
  tenant,
  input
) {
  const filter = {
    businessId: tenant.businessId,
  }

  // Verify current business membership.

  const membership = await Membership.findOne({
    businessId: tenant.businessId,
    userId: tenant.userId,

    isActive: true,

    role: {
      $in: [
        'BUSINESS_ADMIN',
        'STAFF',
      ],
    },
  }).lean()

  if (!membership) {
    throw ApiError.forbidden()
  }

  // ========================================
  // ADMIN ACCESS
  // ========================================

  if (
    membership.role === 'BUSINESS_ADMIN'
  ) {
    if (input.staffId) {
      filter.staffId = input.staffId
    }
  }

  // ========================================
  // STAFF ACCESS
  // ========================================

  else if (
    membership.role === 'STAFF'
  ) {
    const profile = await StaffProfile.findOne({
      businessId: tenant.businessId,
      userId: tenant.userId,
      isActive: true,
    }).lean()

    if (!profile) {
      throw ApiError.forbidden(
        'Active staff profile required'
      )
    }

    // Staff can only view appointments
    // assigned to their own profile.

    if (
      input.staffId &&
      String(input.staffId).toLowerCase() !==
      String(profile._id)
    ) {
      throw ApiError.forbidden(
        'You cannot access another staff member’s appointments'
      )
    }

    filter.staffId = profile._id
  }

  else {
    throw ApiError.forbidden()
  }

  if (input.status) {
    filter.status = input.status
  }

  return paginateAppointments(
    filter,
    input
  )
}

// ==========================================
// GET APPOINTMENT DETAILS
// ==========================================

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

  // ========================================
  // CUSTOMER ACCESS
  // ========================================

  const isCustomer =
    String(appointment.customerId) ===
    String(userId)

  if (isCustomer) {
    return appointmentView(
      appointment
    )
  }

  // ========================================
  // BUSINESS MEMBERSHIP
  // ========================================

  const membership = await Membership.findOne({
    businessId,
    userId,
    isActive: true,
  }).lean()

  if (!membership) {
    throw ApiError.notFound(
      'Appointment not found'
    )
  }

  // ========================================
  // ADMIN ACCESS
  // ========================================

  if (
    membership.role === 'BUSINESS_ADMIN'
  ) {
    return appointmentView(
      appointment
    )
  }

  // ========================================
  // ASSIGNED STAFF ACCESS
  // ========================================

  if (membership.role === 'STAFF') {
    const profile = await StaffProfile.exists({
      _id: appointment.staffId,
      businessId,
      userId,
      isActive: true,
    })

    if (profile) {
      return appointmentView(
        appointment
      )
    }
  }

  // Hide appointment existence from
  // unauthorized users.

  throw ApiError.notFound(
    'Appointment not found'
  )
}
