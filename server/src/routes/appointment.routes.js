
import { Router } from 'express'

import * as controller from '../controllers/appointment.controller.js'

import {
  authenticate,
} from '../middleware/authenticate.js'

import {
  requireTrustedOrigin,
} from '../middleware/csrf.js'

import {
  requireBusinessRole,
} from '../middleware/tenant.js'

import {
  validate,
} from '../middleware/validate.js'

import {
  BUSINESS_ROLES,
} from '../constants/business.js'

import {
  businessParamsSchema,
} from '../validators/business.validator.js'

import {
  availabilityQuerySchema,
  createAppointmentSchema,
  appointmentParamsSchema,
  listAppointmentsSchema,
} from '../validators/appointment.validator.js'

// CACHE CONTROL

function noCache(req, res, next) {
  res.setHeader('Cache-Control', 'no-store')

  next()
}

// ==========================================
// BUSINESS APPOINTMENT ROUTER
// ==========================================

export function createAppointmentRouter() {
  const router = Router()

  const staffAccess = requireBusinessRole(
    BUSINESS_ROLES.ADMIN,
    BUSINESS_ROLES.STAFF
  )

  router.use(requireTrustedOrigin)
  router.use(noCache)

  // GET AVAILABLE SLOTS

  router.get(
    '/:businessId/availability',

    validate({
      params: businessParamsSchema,
      query: availabilityQuerySchema,
    }),

    controller.availability
  )

  // CREATE APPOINTMENT

  router.post(
    '/:businessId/appointments',

    authenticate,

    validate({
      params: businessParamsSchema,
      body: createAppointmentSchema,
    }),

    controller.create
  )

  // LIST BUSINESS APPOINTMENTS

  router.get(
    '/:businessId/appointments',

    authenticate,

    validate({
      params: businessParamsSchema,
      query: listAppointmentsSchema,
    }),

    staffAccess,

    controller.list
  )

  // GET APPOINTMENT DETAILS

  router.get(
    '/:businessId/appointments/:id',

    authenticate,

    validate({
      params: appointmentParamsSchema,
    }),

    controller.details
  )

  return router
}

// ==========================================
// CUSTOMER APPOINTMENT ROUTER
// ==========================================

export function createMyAppointmentRouter() {
  const router = Router()

  router.use(requireTrustedOrigin)
  router.use(noCache)

  // GET CUSTOMER APPOINTMENT HISTORY

  router.get(
    '/appointments',

    authenticate,

    validate({
      query: listAppointmentsSchema,
    }),

    controller.mine
  )

  return router
}
