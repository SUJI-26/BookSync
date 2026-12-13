import { Router } from 'express'

import {
  authenticate,
} from '../middleware/authenticate.js'

import {
  requireTrustedOrigin,
} from '../middleware/csrf.js'

import {
  validate,
} from '../middleware/validate.js'

import {
  appointmentParamsSchema,
} from '../validators/appointment.validator.js'

import {
  cancelAppointmentSchema,
  rescheduleAppointmentSchema,
  finalStatusSchema,
} from '../validators/lifecycle.validator.js'

import * as controller from '../controllers/lifecycle.controller.js'

export function createLifecycleRouter() {
  const router = Router()

  router.use(requireTrustedOrigin)

  router.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store')

    next()
  })

  router.post(
    '/:businessId/appointments/:id/cancel',

    authenticate,

    validate({
      params: appointmentParamsSchema,
      body: cancelAppointmentSchema,
    }),

    controller.cancel
  )

  router.post(
    '/:businessId/appointments/:id/reschedule',

    authenticate,

    validate({
      params: appointmentParamsSchema,
      body: rescheduleAppointmentSchema,
    }),

    controller.reschedule
  )

  router.patch(
    '/:businessId/appointments/:id/status',

    authenticate,

    validate({
      params: appointmentParamsSchema,
      body: finalStatusSchema,
    }),

    controller.finalize
  )

  return router
}