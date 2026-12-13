import { ApiError } from '../utils/ApiError.js'
import { ApiResponse } from '../utils/ApiResponse.js'

import {
  idempotencyKeySchema,
} from '../validators/appointment.validator.js'

import {
  cancelAppointment,
  rescheduleAppointment,
  finalizeAppointment,
} from '../services/appointmentLifecycle.service.js'

function getArguments(req) {
  const parsed = idempotencyKeySchema.safeParse(
    req.get('Idempotency-Key')
  )

  if (!parsed.success) {
    throw ApiError.badRequest(
      'A valid Idempotency-Key header is required'
    )
  }

  return {
    businessId: req.validated.params.businessId,
    appointmentId: req.validated.params.id,
    userId: req.auth.userId,
    input: req.validated.body,
    idempotencyKey: parsed.data,
  }
}

export async function cancel(req, res) {
  const result = await cancelAppointment(
    getArguments(req)
  )

  return ApiResponse.success(res, result)
}

export async function reschedule(req, res) {
  const result = await rescheduleAppointment(
    getArguments(req)
  )

  return ApiResponse.success(res, result)
}

export async function finalize(req, res) {
  const result = await finalizeAppointment(
    getArguments(req)
  )

  return ApiResponse.success(res, result)
}