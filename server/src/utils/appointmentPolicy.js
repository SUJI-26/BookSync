import { ApiError } from './ApiError.js'

export function assertConfirmed(appointment) {
  if (appointment.status !== 'CONFIRMED') {
    throw ApiError.conflict(
      'Only confirmed appointments can be modified',
      'INVALID_STATUS_TRANSITION'
    )
  }
}

export function assertBookingChangeAllowed({
  appointment,
  settings,
  isAdmin = false,
  now = new Date(),
}) {
  assertConfirmed(appointment)

  const remainingMs =
    new Date(appointment.startAt).getTime() -
    now.getTime()

  if (remainingMs <= 0) {
    throw ApiError.conflict(
      'Appointment has already started',
      'APPOINTMENT_ALREADY_STARTED'
    )
  }

  const requiredNotice =
    settings.cancellationNoticeMinutes * 60000

  if (!isAdmin && remainingMs < requiredNotice) {
    throw ApiError.conflict(
      'Appointment change notice period has passed',
      'NOTICE_PERIOD_EXCEEDED'
    )
  }
}

export function assertFinalStatusAllowed({
  appointment,
  status,
  now = new Date(),
}) {
  assertConfirmed(appointment)

  if (!['COMPLETED', 'NO_SHOW'].includes(status)) {
    throw ApiError.validation(
      'Invalid final appointment status'
    )
  }

  if (now.getTime() < new Date(appointment.endAt).getTime()) {
    throw ApiError.conflict(
      'Appointment must end before finalizing its status',
      'APPOINTMENT_NOT_ENDED'
    )
  }
}