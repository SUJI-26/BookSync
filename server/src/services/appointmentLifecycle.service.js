
import mongoose from 'mongoose'
import { randomBytes, createHash } from 'node:crypto'

import { Appointment } from '../models/Appointment.js'
import { SlotReservation } from '../models/SlotReservation.js'
import { IdempotencyKey } from '../models/IdempotencyKey.js'
import { SchedulingGuard } from '../models/SchedulingGuard.js'

import { Business } from '../models/Business.js'
import { Membership } from '../models/Membership.js'
import { StaffProfile } from '../models/StaffProfile.js'
import { User } from '../models/User.js'

import { ApiError } from '../utils/ApiError.js'

import {
  assertBookingChangeAllowed,
  assertFinalStatusAllowed,
} from '../utils/appointmentPolicy.js'

import {
  localDateKey,
  getTimeBlocks,
  generateAvailableSlots,
} from '../utils/scheduling.js'

import {
  loadSchedulingContext,
} from './availability.service.js'

import {
  appointmentView,
} from './appointment.service.js'

import {
  offerReleasedSlot,
} from './waitlist.service.js'

// ==========================================
// TRANSACTION AND AUTHORIZATION
// ==========================================

async function withAppointmentTransaction(
  { businessId, appointmentId, userId },
  operation
) {
  try {
    return await mongoose.connection.transaction(
      async session => {
        const guard = await SchedulingGuard.updateOne(
          { businessId },
          { $inc: { version: 1 } },
          { session }
        )

        if (!guard.matchedCount) {
          throw ApiError.notFound('Business not found')
        }

        const business = await Business.findOne({
          _id: businessId,
          isActive: true,
        }).session(session)

        if (!business) {
          throw ApiError.notFound('Business not found')
        }

        const user = await User.exists({
          _id: userId,
          isActive: true,
        }).session(session)

        if (!user) {
          throw ApiError.unauthorized()
        }

        const appointment = await Appointment.findOne({
          _id: appointmentId,
          businessId,
        }).session(session)

        if (!appointment) {
          throw ApiError.notFound(
            'Appointment not found'
          )
        }

        const membership = await Membership.findOne({
          businessId,
          userId,
          isActive: true,
        }).session(session)

        const isAdmin =
          membership?.role === 'BUSINESS_ADMIN'

        const isCustomer =
          String(appointment.customerId) ===
          String(userId)

        let isAssignedStaff = false

        if (membership?.role === 'STAFF') {
          const profile = await StaffProfile.exists({
            _id: appointment.staffId,
            businessId,
            userId,
            isActive: true,
          }).session(session)

          isAssignedStaff = Boolean(profile)
        }

        if (
          !isAdmin &&
          !isCustomer &&
          !isAssignedStaff
        ) {
          throw ApiError.notFound(
            'Appointment not found'
          )
        }

        return operation({
          session,
          business,
          appointment,
          isAdmin,
          isCustomer,
          isAssignedStaff,
        })
      }
    )
  } catch (error) {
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
// IDEMPOTENCY
// ==========================================

function requestHash(payload) {
  return createHash('sha256')
    .update(JSON.stringify(payload))
    .digest('hex')
}

async function getReplay(filter, hash, session) {
  const previous = await IdempotencyKey.findOne(
    filter
  ).session(session).lean()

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

function idempotencyFilter(args, operation) {
  return {
    businessId: args.businessId,
    userId: args.userId,
    operation,
    key: args.idempotencyKey,
  }
}

// ==========================================
// RELEASE EXISTING RESERVATIONS
// ==========================================

async function releaseReservations(
  appointment,
  session
) {
  const result = await SlotReservation.deleteMany(
    {
      businessId: appointment.businessId,
      staffId: appointment.staffId,
      appointmentId: appointment._id,
      reservationType: 'BOOKING',
    },
    { session }
  )

  const expectedBlocks = getTimeBlocks(
    appointment.startAt,
    appointment.endAt
  ).length

  if (result.deletedCount !== expectedBlocks) {
    throw new Error(
      'Appointment reservation integrity mismatch'
    )
  }
}

// ==========================================
// CANCELLATION
// ==========================================

export async function cancelAppointment(args) {
  return withAppointmentTransaction(
    args,

    async ({
      session,
      business,
      appointment,
      isAdmin,
      isCustomer,
    }) => {
      if (!isAdmin && !isCustomer) {
        throw ApiError.forbidden()
      }

      const filter = idempotencyFilter(
        args,
        'CANCEL_APPOINTMENT'
      )

      const hash = requestHash([
        String(appointment._id),
        args.input.reason,
      ])

      const replay = await getReplay(
        filter,
        hash,
        session
      )

      if (replay) return replay

      assertBookingChangeAllowed({
        appointment,
        settings: business.settings,
        isAdmin,
      })

  const offered = await offerReleasedSlot({
  slot: appointment,

  sourceFilter: {
    businessId: appointment.businessId,
    staffId: appointment.staffId,
    appointmentId: appointment._id,
    reservationType: 'BOOKING',
  },

  business,
  session,

  skipCustomerId: appointment.customerId,
})

if (!offered) {
  await releaseReservations(
    appointment,
    session
  )
}

      appointment.status = 'CANCELLED'
      appointment.cancelledAt = new Date()

      appointment.cancellationReason =
        args.input.reason

      await appointment.save({ session })

      const response = {
        ...appointmentView(appointment),

        cancelledAt:
          appointment.cancelledAt.toISOString(),

        cancellationReason:
          appointment.cancellationReason,
      }

      await saveReplay(
        filter,
        hash,
        response,
        session
      )

      return response
    }
  )
}

// ==========================================
// RESCHEDULING
// ==========================================

export async function rescheduleAppointment(args) {
  return withAppointmentTransaction(
    args,

    async ({
      session,
      business,
      appointment,
      isAdmin,
      isCustomer,
    }) => {
      if (!isAdmin && !isCustomer) {
        throw ApiError.forbidden()
      }

      const { staffId, startAt } = args.input

      const filter = idempotencyFilter(
        args,
        'RESCHEDULE_APPOINTMENT'
      )

      const hash = requestHash([
        String(appointment._id),
        staffId,
        startAt.toISOString(),
      ])

      const replay = await getReplay(
        filter,
        hash,
        session
      )

      if (replay) return replay

      assertBookingChangeAllowed({
        appointment,
        settings: business.settings,
        isAdmin,
      })

      if (
        String(appointment.staffId) === staffId &&
        appointment.startAt.getTime() === startAt.getTime()
      ) {
        throw ApiError.badRequest(
          'Select a different appointment slot'
        )
      }

      const date = localDateKey(startAt)

      const context = await loadSchedulingContext({
        businessId: args.businessId,
        serviceId: appointment.serviceId,
        staffId,
        date,
        session,
      })

      // Ignore the original appointment's own reservations.

      const reservations = context.reservations.filter(
        item =>
          String(item.appointmentId) !==
          String(appointment._id)
      )

      const slots = generateAvailableSlots({
        ...context,
        date,
        reservations,

        service: {
          ...context.service,

          // Preserve original booking duration.
          durationMinutes: appointment.durationMinutes,
        },

        now: new Date(),
      })

      const selectedSlot = slots.find(
        slot => slot.startAt === startAt.toISOString()
      )

      if (!selectedSlot) {
        throw ApiError.conflict(
          'Selected appointment slot is unavailable',
          'SLOT_UNAVAILABLE'
        )
      }

      const endAt = new Date(selectedSlot.endAt)

      // Check overlapping customer appointments.

      const customerConflict = await Appointment.exists({
        _id: { $ne: appointment._id },
        businessId: args.businessId,
        customerId: appointment.customerId,
        status: 'CONFIRMED',

        startAt: { $lt: endAt },
        endAt: { $gt: startAt },
      }).session(session)

      if (customerConflict) {
        throw ApiError.conflict(
          'Customer has an overlapping appointment',
          'CUSTOMER_SCHEDULE_CONFLICT'
        )
      }

      // Create the replacement appointment.

      const [replacement] = await Appointment.create(
        [{
          businessId: appointment.businessId,
          customerId: appointment.customerId,

          staffId: context.staff._id,
          serviceId: appointment.serviceId,

          bookingReference:
            `BS-${randomBytes(8).toString('hex').toUpperCase()}`,

          startAt,
          endAt,

          durationMinutes:
            appointment.durationMinutes,

          serviceName:
            appointment.serviceName,

          priceMinor:
            appointment.priceMinor,

          status: 'CONFIRMED',
          source: appointment.source,

          previousAppointmentId:
            appointment._id,
        }],
        { session }
      )

      // ==========================================
      // OVERLAPPING RESERVATION BLOCK TRANSFER
      // ==========================================

      const oldBlocks = getTimeBlocks(
        appointment.startAt,
        appointment.endAt
      )

      const newBlocks = getTimeBlocks(
        startAt,
        endAt
      )

      const sameStaff =
        String(appointment.staffId) ===
        String(context.staff._id)

      const oldTimes = new Set(
        oldBlocks.map(block => block.getTime())
      )

      const newTimes = new Set(
        newBlocks.map(block => block.getTime())
      )

      // Blocks that belong to both appointments.

      const retainedBlocks = sameStaff
        ? oldBlocks.filter(block =>
            newTimes.has(block.getTime())
          )
        : []

      // Blocks that are no longer needed.

      const releasedBlocks = oldBlocks.filter(
        block =>
          !sameStaff ||
          !newTimes.has(block.getTime())
      )

      // New blocks that must be reserved.

      const insertedBlocks = newBlocks.filter(
        block =>
          !sameStaff ||
          !oldTimes.has(block.getTime())
      )

      const oldFilter = {
        businessId: appointment.businessId,
        staffId: appointment.staffId,
        appointmentId: appointment._id,
        reservationType: 'BOOKING',
      }

      // Transfer shared reservation blocks.

      if (retainedBlocks.length > 0) {
        const transferred =
          await SlotReservation.updateMany(
            {
              ...oldFilter,

              blockStart: {
                $in: retainedBlocks,
              },
            },
            {
              $set: {
                appointmentId: replacement._id,
              },
            },
            { session }
          )

        if (
          transferred.matchedCount !==
          retainedBlocks.length
        ) {
          throw new Error(
            'Reservation integrity mismatch'
          )
        }
      }

      // Release unused original reservation blocks.

if (releasedBlocks.length > 0) {
  let offered = false

  // Recover the old slot only if its complete
  // reservation interval has been released.
  if (releasedBlocks.length === oldBlocks.length) {
    offered = await offerReleasedSlot({
      slot: appointment,
      sourceFilter: oldFilter,
      business,
      session,

      skipCustomerId: appointment.customerId,
    })
  }

  if (!offered) {
    const released =
      await SlotReservation.deleteMany(
        {
          ...oldFilter,

          blockStart: {
            $in: releasedBlocks,
          },
        },
        { session }
      )

    if (
      released.deletedCount !==
      releasedBlocks.length
    ) {
      throw new Error(
        'Reservation integrity mismatch'
      )
    }
  }
}

      // Reserve additional blocks for the replacement.

      if (insertedBlocks.length > 0) {
        await SlotReservation.insertMany(
          insertedBlocks.map(blockStart => ({
            businessId: appointment.businessId,

            staffId: context.staff._id,

            blockStart,

            reservationType: 'BOOKING',

            appointmentId: replacement._id,
          })),
          {
            session,
            ordered: true,
          }
        )
      }

      // Mark the original appointment as rescheduled.

      appointment.status = 'RESCHEDULED'

      await appointment.save({ session })

      const response = {
        previousAppointment:
          appointmentView(appointment),

        appointment: {
          ...appointmentView(replacement),

          previousAppointmentId:
            String(appointment._id),
        },
      }

      await saveReplay(
        filter,
        hash,
        response,
        session
      )

      return response
    }
  )
}

// ==========================================
// COMPLETED AND NO-SHOW STATUS
// ==========================================

export async function finalizeAppointment(args) {
  return withAppointmentTransaction(
    args,

    async ({
      session,
      appointment,
      isAdmin,
      isAssignedStaff,
    }) => {
      if (!isAdmin && !isAssignedStaff) {
        throw ApiError.forbidden()
      }

      const filter = idempotencyFilter(
        args,
        'FINALIZE_APPOINTMENT'
      )

      const hash = requestHash([
        String(appointment._id),
        args.input.status,
      ])

      const replay = await getReplay(
        filter,
        hash,
        session
      )

      if (replay) return replay

      assertFinalStatusAllowed({
        appointment,
        status: args.input.status,
      })

      await releaseReservations(
        appointment,
        session
      )

      appointment.status = args.input.status

      await appointment.save({ session })

      const response = appointmentView(
        appointment
      )

      await saveReplay(
        filter,
        hash,
        response,
        session
      )

      return response
    }
  )
}
