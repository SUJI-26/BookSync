
import { Appointment } from '../models/Appointment.js'

import {
  SlotReservation,
} from '../models/SlotReservation.js'

import { ApiError } from '../utils/ApiError.js'

import { SLOT_MS } from '../utils/scheduling.js'

export async function assertNoFutureReservations({
  businessId,
  staffId,
  session,
}) {
  const currentBlock = new Date(
    Math.floor(Date.now() / SLOT_MS) * SLOT_MS
  )

  const filter = {
    businessId,

    blockStart: {
      $gte: currentBlock,
    },
  }

  if (staffId) {
    filter.staffId = staffId
  }

  const reservation = await SlotReservation.exists(
    filter
  ).session(session)

  if (reservation) {
    throw ApiError.conflict(
      'Resolve existing appointments before modifying this schedule',
      'ACTIVE_RESERVATIONS_EXIST'
    )
  }
}

export async function assertServiceCanDeactivate({
  businessId,
  serviceId,
  session,
}) {
  const appointment = await Appointment.exists({
    businessId,
    serviceId,
    status: 'CONFIRMED',
    endAt: { $gt: new Date() },
  }).session(session)

  const hold = await SlotReservation.exists({
    businessId,
    reservationType: 'HOLD',
  }).session(session)

  if (appointment || hold) {
    throw ApiError.conflict(
      'Resolve active appointments or holds before deactivating services',
      'ACTIVE_RESERVATIONS_EXIST'
    )
  }
}

export async function assertNoBlockConflict({
  businessId,
  staffId,
  startAt,
  endAt,
  session,
}) {
  const reservation = await SlotReservation.exists({
    businessId,
    staffId,

    blockStart: {
      $gte: startAt,
      $lt: endAt,
    },
  }).session(session)

  if (reservation) {
    throw ApiError.conflict(
      'Blocked period conflicts with a reserved appointment',
      'BLOCK_BOOKING_CONFLICT'
    )
  }
}
