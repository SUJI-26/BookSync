
import mongoose from 'mongoose'
import { randomBytes } from 'node:crypto'

import { Business } from '../models/Business.js'
import { User } from '../models/User.js'
import { Service } from '../models/Service.js'

import { Appointment } from '../models/Appointment.js'
import { SlotReservation } from '../models/SlotReservation.js'
import { SchedulingGuard } from '../models/SchedulingGuard.js'

import { WaitlistEntry } from '../models/WaitlistEntry.js'
import { AppointmentOffer } from '../models/AppointmentOffer.js'

import { ApiError } from '../utils/ApiError.js'

import {
  localDateKey,
  getTimeBlocks,
  generateAvailableSlots,
  isWithinBookingWindow,
} from '../utils/scheduling.js'

import {
  calculateOfferExpiry,
  isOfferExpired,
  matchesWaitlistEntry,
} from '../utils/waitlistPolicy.js'

import {
  loadSchedulingContext,
} from './availability.service.js'

import {
  appointmentView,
} from './appointment.service.js'

import { recordEvent } from './event.service.js'
import { EVENTS } from '../utils/eventTypes.js'

// ==========================================
// RESPONSE UTILITIES
// ==========================================

function entryView(entry) {
  return {
    id: String(entry._id),
    businessId: String(entry.businessId),
    customerId: String(entry.customerId),
    serviceId: String(entry.serviceId),

    staffId: entry.staffId
      ? String(entry.staffId)
      : null,

    date: entry.date,
    earliestStartAt: entry.earliestStartAt,
    latestStartAt: entry.latestStartAt,
    status: entry.status,

    currentOfferId: entry.currentOfferId
      ? String(entry.currentOfferId)
      : null,

    createdAt: entry.createdAt,
  }
}

function offerView(offer) {
  return {
    id: String(offer._id),
    businessId: String(offer.businessId),

    waitlistEntryId:
      String(offer.waitlistEntryId),

    serviceId: String(offer.serviceId),
    staffId: String(offer.staffId),

    serviceName: offer.serviceName,
    durationMinutes: offer.durationMinutes,
    priceMinor: offer.priceMinor,

    startAt: offer.startAt,
    endAt: offer.endAt,
    expiresAt: offer.expiresAt,

    status: offer.status,

    appointmentId: offer.appointmentId
      ? String(offer.appointmentId)
      : null,

    createdAt: offer.createdAt,
  }
}

// ==========================================
// TRANSACTION GUARD
// ==========================================

async function withGuard(
  businessId,
  operation,
  allowInactive = false
) {
  return mongoose.connection.transaction(
    async session => {
      const guard = await SchedulingGuard.updateOne(
        { businessId },
        { $inc: { version: 1 } },
        { session }
      )

      if (!guard.matchedCount) {
        throw ApiError.notFound('Business not found')
      }

      const business = await Business.findById(
        businessId
      ).session(session)

      if (
        !business ||
        (!allowInactive && !business.isActive)
      ) {
        throw ApiError.notFound('Business not found')
      }

      return operation(session, business)
    }
  )
}

// ==========================================
// JOIN WAITLIST
// ==========================================

export async function joinWaitlist({
  businessId,
  userId,
  input,
}) {
  try {
    return await withGuard(
      businessId,

      async (session, business) => {
        const now = new Date()

        const user = await User.exists({
          _id: userId,
          isActive: true,
        }).session(session)

        if (!user) {
          throw ApiError.unauthorized()
        }

        const date = localDateKey(
          input.earliestStartAt
        )

        if (
          input.earliestStartAt <= now ||
          !isWithinBookingWindow(
            date,
            business.settings,
            now
          )
        ) {
          throw ApiError.validation(
            'Waitlist time must be within the future booking window'
          )
        }

        const service = await Service.findOne({
          _id: input.serviceId,
          businessId,
          isActive: true,
        }).session(session)

        if (!service) {
          throw ApiError.notFound('Service not found')
        }

        // Verify optional staff preference.

        if (input.staffId) {
          await loadSchedulingContext({
            businessId,
            serviceId: input.serviceId,
            staffId: input.staffId,
            date,
            session,
          })
        }

        // Close obsolete waiting entries.

        await WaitlistEntry.updateMany(
          {
            businessId,
            customerId: userId,
            serviceId: input.serviceId,
            active: true,
            status: 'WAITING',
            latestStartAt: { $lte: now },
          },
          {
            $set: {
              status: 'EXPIRED',
              active: false,
            },
          },
          { session }
        )

        const existing = await WaitlistEntry.exists({
          businessId,
          customerId: userId,
          serviceId: input.serviceId,
          active: true,
        }).session(session)

        if (existing) {
          throw ApiError.conflict(
            'You already have an active waitlist entry',
            'WAITLIST_ALREADY_JOINED'
          )
        }

        const [entry] = await WaitlistEntry.create(
          [{
            businessId,
            customerId: userId,

            serviceId: input.serviceId,
            staffId: input.staffId || null,

            date,

            earliestStartAt:
              input.earliestStartAt,

            latestStartAt:
              input.latestStartAt,

            status: 'WAITING',
            active: true,
          }],
          { session }
        )

        // SESSION 9: WAITLIST JOINED EVENT

        await recordEvent({
          businessId,

          actorId: userId,
          recipientId: userId,

          action: EVENTS.WAITLIST_JOINED,

          entityType: 'WAITLIST',
          entityId: entry._id,

          session,
        })

        return entryView(entry)
      }
    )
  } catch (error) {
    if (error.code === 11000) {
      throw ApiError.conflict(
        'You already have an active waitlist entry',
        'WAITLIST_ALREADY_JOINED'
      )
    }

    throw error
  }
}

// ==========================================
// QUERY OPERATIONS
// ==========================================

export async function listMyWaitlist(userId) {
  const entries = await WaitlistEntry.find({
    customerId: userId,
  })
    .sort({ createdAt: -1, _id: -1 })
    .limit(100)
    .lean()

  return entries.map(entryView)
}

export async function listMyOffers(userId) {
  const offers = await AppointmentOffer.find({
    customerId: userId,
  })
    .sort({ createdAt: -1, _id: -1 })
    .limit(100)
    .lean()

  return offers.map(offerView)
}

export async function listBusinessWaitlist(
  businessId
) {
  const entries = await WaitlistEntry.find({
    businessId,
    active: true,
  })
    .sort({ createdAt: 1, _id: 1 })
    .limit(100)
    .lean()

  return entries.map(entryView)
}

// ==========================================
// WITHDRAW WAITLIST
// ==========================================

export async function withdrawWaitlist({
  businessId,
  userId,
  entryId,
}) {
  return withGuard(
    businessId,

    async session => {
      const entry = await WaitlistEntry.findOne({
        _id: entryId,
        businessId,
        customerId: userId,
      }).session(session)

      if (!entry) {
        throw ApiError.notFound(
          'Waitlist entry not found'
        )
      }

      if (entry.status === 'WITHDRAWN') {
        return entryView(entry)
      }

      if (entry.status !== 'WAITING') {
        throw ApiError.conflict(
          'Only waiting entries can be withdrawn. Decline an active offer instead.',
          'INVALID_WAITLIST_STATUS'
        )
      }

      entry.status = 'WITHDRAWN'
      entry.active = false

      await entry.save({ session })

      // SESSION 9: WAITLIST WITHDRAWN EVENT

      await recordEvent({
        businessId,

        actorId: userId,
        recipientId: userId,

        action: EVENTS.WAITLIST_WITHDRAWN,

        entityType: 'WAITLIST',
        entityId: entry._id,

        session,
      })

      return entryView(entry)
    }
  )
}

// ==========================================
// RESERVATION INTEGRITY
// ==========================================

async function verifyReservationBlocks(
  slot,
  sourceFilter,
  session
) {
  const expected = getTimeBlocks(
    slot.startAt,
    slot.endAt
  )

  const rows = await SlotReservation.find(
    sourceFilter
  ).session(session).lean()

  const actual = new Set(
    rows.map(row =>
      new Date(row.blockStart).getTime()
    )
  )

  if (
    rows.length !== expected.length ||
    !expected.every(
      block => actual.has(block.getTime())
    )
  ) {
    throw new Error(
      'Waitlist reservation integrity mismatch'
    )
  }

  return rows
}

// ==========================================
// FIFO OFFER ALLOCATION
// ==========================================

// Must be called inside a transaction that
// has already acquired the business guard.

export async function offerReleasedSlot({
  slot,
  sourceFilter,
  business,
  session,
  skipCustomerId,
}) {
  if (!business.isActive) return false

  const now = new Date()

  const expiresAt = calculateOfferExpiry(
    slot.startAt,
    business.settings,
    now
  )

  if (!expiresAt) return false

  const date = localDateKey(slot.startAt)

  // Locate matching customers in FIFO order.

  const filter = {
    businessId: slot.businessId,
    serviceId: slot.serviceId,

    date,
    status: 'WAITING',
    active: true,

    earliestStartAt: {
      $lte: slot.startAt,
    },

    latestStartAt: {
      $gte: slot.startAt,
    },

    $or: [
      { staffId: null },
      { staffId: slot.staffId },
    ],
  }

  if (skipCustomerId) {
    filter.customerId = {
      $ne: skipCustomerId,
    }
  }

  const candidates = await WaitlistEntry.find(
    filter
  )
    .sort({ createdAt: 1, _id: 1 })
    .session(session)

  if (!candidates.length) return false

  const sourceRows =
    await verifyReservationBlocks(
      slot,
      sourceFilter,
      session
    )

  let context

  try {
    context = await loadSchedulingContext({
      businessId: slot.businessId,
      serviceId: slot.serviceId,
      staffId: slot.staffId,
      date,
      session,
    })
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.statusCode === 404
    ) {
      return false
    }

    throw error
  }

  // Require a complete interval matching
  // the current service duration.

  if (
    context.service.durationMinutes !==
    slot.durationMinutes
  ) {
    return false
  }

  // Ignore only the blocks being transferred.

  const sourceIds = new Set(
    sourceRows.map(row => String(row._id))
  )

  const reservations =
    context.reservations.filter(
      row => !sourceIds.has(String(row._id))
    )

  const available = generateAvailableSlots({
    ...context,
    date,
    reservations,
    now,
  })

  const matchesSlot = available.some(
    item =>
      item.startAt ===
        new Date(slot.startAt).toISOString() &&
      item.endAt ===
        new Date(slot.endAt).toISOString()
  )

  if (!matchesSlot) return false

  // Select the first eligible customer.

  for (const candidate of candidates) {
    if (!matchesWaitlistEntry(candidate, slot)) {
      continue
    }

    const activeUser = await User.exists({
      _id: candidate.customerId,
      isActive: true,
    }).session(session)

    if (!activeUser) {
      candidate.status = 'EXPIRED'
      candidate.active = false

      await candidate.save({ session })

      continue
    }

    // Skip overlapping confirmed appointments.

    const existingBooking = await Appointment.exists({
      businessId: slot.businessId,

      customerId: candidate.customerId,

      status: 'CONFIRMED',

      startAt: { $lt: slot.endAt },
      endAt: { $gt: slot.startAt },
    }).session(session)

    if (existingBooking) continue

    // Skip overlapping pending offers.

    const existingOffer =
      await AppointmentOffer.exists({
        businessId: slot.businessId,

        customerId: candidate.customerId,

        status: 'PENDING',

        expiresAt: { $gt: new Date() },

        startAt: { $lt: slot.endAt },
        endAt: { $gt: slot.startAt },
      }).session(session)

    if (existingOffer) continue

    const deadline = calculateOfferExpiry(
      slot.startAt,
      business.settings,
      new Date()
    )

    if (!deadline) return false

    // Create appointment offer.

    const [offer] = await AppointmentOffer.create(
      [{
        businessId: slot.businessId,

        waitlistEntryId: candidate._id,

        customerId: candidate.customerId,

        serviceId: slot.serviceId,
        staffId: slot.staffId,

        serviceName: context.service.name,

        durationMinutes:
          context.service.durationMinutes,

        priceMinor:
          context.service.priceMinor,

        startAt: slot.startAt,
        endAt: slot.endAt,

        expiresAt: deadline,

        status: 'PENDING',
      }],
      { session }
    )

    // Transfer existing reservation blocks
    // directly into a temporary HOLD.

    const transferred =
      await SlotReservation.updateMany(
        sourceFilter,

        {
          $set: {
            reservationType: 'HOLD',
            offerId: offer._id,
            expiresAt: deadline,
          },

          $unset: {
            appointmentId: 1,
          },
        },

        { session }
      )

    if (
      transferred.matchedCount !==
      sourceRows.length
    ) {
      throw new Error(
        'Failed to transfer all reservation blocks'
      )
    }

    candidate.status = 'OFFERED'

    candidate.currentOfferId = offer._id

    await candidate.save({ session })

    // SESSION 9: OFFER CREATED EVENT

    await recordEvent({
      businessId: slot.businessId,

      actorId: null,
      recipientId: candidate.customerId,

      action: EVENTS.OFFER_CREATED,

      entityType: 'OFFER',
      entityId: offer._id,

      session,
    })

    return true
  }

  return false
}

// ==========================================
// ACCEPT OFFER
// ==========================================

export async function acceptOffer({
  businessId,
  userId,
  offerId,
}) {
  return withGuard(
    businessId,

    async (session, business) => {
      const offer = await AppointmentOffer.findOne({
        _id: offerId,
        businessId,
        customerId: userId,
      }).session(session)

      if (!offer) {
        throw ApiError.notFound('Offer not found')
      }

      // Return existing booking on repeated acceptance.

      if (offer.status === 'ACCEPTED') {
        const existing = await Appointment.findOne({
          offerId: offer._id,
          businessId,
          customerId: userId,
        }).session(session)

        if (!existing) {
          throw new Error(
            'Accepted offer has no appointment'
          )
        }

        return appointmentView(existing)
      }

      if (offer.status !== 'PENDING') {
        throw ApiError.conflict(
          'This offer is no longer active',
          'OFFER_NOT_ACTIVE'
        )
      }

      const now = new Date()

      if (
        isOfferExpired(offer, now) ||
        offer.startAt <= now
      ) {
        throw ApiError.conflict(
          'This appointment offer has expired',
          'OFFER_EXPIRED'
        )
      }

      const customer = await User.exists({
        _id: userId,
        isActive: true,
      }).session(session)

      if (!customer) {
        throw ApiError.unauthorized()
      }

      const entry = await WaitlistEntry.findOne({
        _id: offer.waitlistEntryId,
        businessId,
        customerId: userId,

        status: 'OFFERED',
        active: true,

        currentOfferId: offer._id,
      }).session(session)

      if (!entry) {
        throw new Error(
          'Offer waitlist entry is inconsistent'
        )
      }

      // Verify active business, service and staff.

      await loadSchedulingContext({
        businessId,
        serviceId: offer.serviceId,
        staffId: offer.staffId,

        date: localDateKey(offer.startAt),

        session,
      })

      // Check overlapping customer bookings.

      const conflict = await Appointment.exists({
        businessId,

        customerId: userId,

        status: 'CONFIRMED',

        startAt: { $lt: offer.endAt },
        endAt: { $gt: offer.startAt },
      }).session(session)

      if (conflict) {
        throw ApiError.conflict(
          'You already have an overlapping appointment',
          'CUSTOMER_SCHEDULE_CONFLICT'
        )
      }

      const sourceFilter = {
        businessId,

        staffId: offer.staffId,
        offerId: offer._id,

        reservationType: 'HOLD',
      }

      const rows = await verifyReservationBlocks(
        offer,
        sourceFilter,
        session
      )

      // Recheck expiry before accepting.

      if (isOfferExpired(offer)) {
        throw ApiError.conflict(
          'This appointment offer has expired',
          'OFFER_EXPIRED'
        )
      }

      // Create confirmed appointment.

      const [appointment] = await Appointment.create(
        [{
          businessId,

          customerId: userId,

          staffId: offer.staffId,
          serviceId: offer.serviceId,

          bookingReference:
            `BS-${randomBytes(8).toString('hex').toUpperCase()}`,

          startAt: offer.startAt,
          endAt: offer.endAt,

          durationMinutes:
            offer.durationMinutes,

          serviceName:
            offer.serviceName,

          priceMinor:
            offer.priceMinor,

          status: 'CONFIRMED',
          source: 'WAITLIST',

          offerId: offer._id,
        }],
        { session }
      )

      // Convert HOLD blocks into BOOKING blocks.

      const converted =
        await SlotReservation.updateMany(
          sourceFilter,

          {
            $set: {
              reservationType: 'BOOKING',
              appointmentId: appointment._id,
            },

            $unset: {
              offerId: 1,
              expiresAt: 1,
            },
          },

          { session }
        )

      if (converted.matchedCount !== rows.length) {
        throw new Error(
          'Failed to convert all held reservations'
        )
      }

      offer.status = 'ACCEPTED'

      offer.closedAt = new Date()

      offer.appointmentId = appointment._id

      await offer.save({ session })

      entry.status = 'BOOKED'
      entry.active = false

      await entry.save({ session })

      // SESSION 9: OFFER ACCEPTED EVENT

      await recordEvent({
        businessId,

        actorId: userId,
        recipientId: userId,

        action: EVENTS.OFFER_ACCEPTED,

        entityType: 'APPOINTMENT',
        entityId: appointment._id,

        session,
      })

      return appointmentView(appointment)
    }
  )
}

// ==========================================
// CLOSE OFFER AND RECOVER SLOT
// ==========================================

async function closeOfferAndRecover({
  offer,
  business,
  session,
  status,
}) {
  const entry = await WaitlistEntry.findOne({
    _id: offer.waitlistEntryId,

    businessId: offer.businessId,

    customerId: offer.customerId,

    status: 'OFFERED',
    active: true,

    currentOfferId: offer._id,
  }).session(session)

  if (!entry) {
    throw new Error(
      'Offer waitlist entry is inconsistent'
    )
  }

  const sourceFilter = {
    businessId: offer.businessId,

    staffId: offer.staffId,
    offerId: offer._id,

    reservationType: 'HOLD',
  }

  const rows = await verifyReservationBlocks(
    offer,
    sourceFilter,
    session
  )

  offer.status = status

  offer.closedAt = new Date()

  await offer.save({ session })

  entry.status = status
  entry.active = false

  await entry.save({ session })

  // SESSION 9: OFFER DECLINED / EXPIRED EVENT

  await recordEvent({
    businessId: offer.businessId,

    actorId: status === 'DECLINED'
      ? offer.customerId
      : null,

    recipientId: offer.customerId,

    action: status === 'DECLINED'
      ? EVENTS.OFFER_DECLINED
      : EVENTS.OFFER_EXPIRED,

    entityType: 'OFFER',
    entityId: offer._id,

    session,
  })

  // Transfer the hold to the next customer.

  const recovered = await offerReleasedSlot({
    slot: offer,
    sourceFilter,
    business,
    session,

    skipCustomerId: offer.customerId,
  })

  // Release publicly if no candidate is eligible.

  if (!recovered) {
    const released =
      await SlotReservation.deleteMany(
        sourceFilter,
        { session }
      )

    if (released.deletedCount !== rows.length) {
      throw new Error(
        'Failed to release all held reservations'
      )
    }
  }

  return {
    offer: offerView(offer),

    transferredToNextCustomer: recovered,
  }
}

// ==========================================
// DECLINE OFFER
// ==========================================

export async function declineOffer({
  businessId,
  userId,
  offerId,
}) {
  return withGuard(
    businessId,

    async (session, business) => {
      const offer = await AppointmentOffer.findOne({
        _id: offerId,
        businessId,
        customerId: userId,
      }).session(session)

      if (!offer) {
        throw ApiError.notFound('Offer not found')
      }

      // Prevent duplicate decline processing.

      if (
        offer.status === 'DECLINED' ||
        offer.status === 'EXPIRED'
      ) {
        return {
          offer: offerView(offer),
        }
      }

      if (offer.status !== 'PENDING') {
        throw ApiError.conflict(
          'This offer is no longer active',
          'OFFER_NOT_ACTIVE'
        )
      }

      const status = isOfferExpired(offer)
        ? 'EXPIRED'
        : 'DECLINED'

      return closeOfferAndRecover({
        offer,
        business,
        session,
        status,
      })
    },

    true
  )
}

// ==========================================
// BACKGROUND OFFER EXPIRATION
// ==========================================

export async function expireOffer(
  businessId,
  offerId
) {
  return withGuard(
    businessId,

    async (session, business) => {
      const offer = await AppointmentOffer.findOne({
        _id: offerId,
        businessId,

        status: 'PENDING',

        expiresAt: {
          $lte: new Date(),
        },
      }).session(session)

      // Another request may have processed it.

      if (!offer) return false

      await closeOfferAndRecover({
        offer,
        business,
        session,

        status: 'EXPIRED',
      })

      return true
    },

    true
  )
}

export async function expireDueOffers() {
  const offers = await AppointmentOffer.find({
    status: 'PENDING',

    expiresAt: {
      $lte: new Date(),
    },
  })
    .sort({ expiresAt: 1, _id: 1 })
    .limit(100)
    .select('_id businessId')
    .lean()

  let processed = 0

  for (const offer of offers) {
    try {
      const expired = await expireOffer(
        offer.businessId,
        offer._id
      )

      if (expired) processed++

    } catch (error) {
      console.error({
        event: 'WAITLIST_EXPIRY_FAILED',

        offerId: String(offer._id),

        error: error.name,
      })
    }
  }

  // Housekeeping: expire obsolete waiting entries.

  await WaitlistEntry.updateMany(
    {
      status: 'WAITING',
      active: true,

      latestStartAt: {
        $lte: new Date(),
      },
    },

    {
      $set: {
        status: 'EXPIRED',
        active: false,
      },
    }
  )

  return processed
}
