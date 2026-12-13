
import { ApiError } from '../utils/ApiError.js'
import { ApiResponse } from '../utils/ApiResponse.js'

import {
  idempotencyKeySchema,
} from '../validators/appointment.validator.js'

import {
  getAvailability,
} from '../services/availability.service.js'

import * as appointments from '../services/appointment.service.js'

// GET AVAILABLE SLOTS

export async function availability(req, res) {
  const result = await getAvailability(
    req.validated.params.businessId,
    req.validated.query
  )

  return ApiResponse.success(res, result)
}

// CREATE APPOINTMENT

export async function create(req, res) {
  const parsed = idempotencyKeySchema.safeParse(
    req.get('Idempotency-Key')
  )

  if (!parsed.success) {
    throw ApiError.badRequest(
      'A valid Idempotency-Key header is required'
    )
  }

  const result = await appointments.createAppointment({
    businessId: req.validated.params.businessId,
    userId: req.auth.userId,
    input: req.validated.body,
    idempotencyKey: parsed.data,
  })

  return ApiResponse.created(res, result)
}

// CUSTOMER APPOINTMENT HISTORY

export async function mine(req, res) {
  const result = await appointments.listMyAppointments(
    req.auth.userId,
    req.validated.query
  )

  return ApiResponse.paginated(
    res,
    result.data,
    result.pagination
  )
}

// BUSINESS APPOINTMENTS

export async function list(req, res) {
  const result = await appointments.listBusinessAppointments(
    req.tenant,
    req.validated.query
  )

  return ApiResponse.paginated(
    res,
    result.data,
    result.pagination
  )
}

// APPOINTMENT DETAILS

export async function details(req, res) {
  const result = await appointments.getAppointmentDetails({
    businessId: req.validated.params.businessId,
    appointmentId: req.validated.params.id,
    userId: req.auth.userId,
  })

  return ApiResponse.success(res, result)
}
