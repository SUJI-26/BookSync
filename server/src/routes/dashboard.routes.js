import { Router } from 'express'

import { authenticate } from '../middleware/authenticate.js'

import {
  requireTrustedOrigin,
} from '../middleware/csrf.js'

import {
  requireBusinessRole,
} from '../middleware/tenant.js'

import { validate } from '../middleware/validate.js'

import {
  businessParamsSchema,
} from '../validators/business.validator.js'

import {
  notificationQuerySchema,
  notificationParamsSchema,
  activityQuerySchema,
  analyticsQuerySchema,
} from '../validators/dashboard.validator.js'

import * as controller from '../controllers/dashboard.controller.js'

function noCache(req, res, next) {
  res.setHeader('Cache-Control', 'no-store')

  next()
}

export function createNotificationRouter() {
  const router = Router()

  router.use(requireTrustedOrigin)
  router.use(noCache)

  router.get(
    '/notifications',

    authenticate,

    validate({
      query: notificationQuerySchema,
    }),

    controller.notifications
  )

  router.patch(
    '/notifications/read-all',

    authenticate,

    controller.readAllNotifications
  )

  router.patch(
    '/notifications/:id/read',

    authenticate,

    validate({
      params: notificationParamsSchema,
    }),

    controller.readNotification
  )

  return router
}

export function createDashboardRouter() {
  const router = Router()

  router.use(requireTrustedOrigin)
  router.use(noCache)

  const adminOnly = requireBusinessRole(
    'BUSINESS_ADMIN'
  )

  router.get(
    '/:businessId/activity',

    authenticate,

    validate({
      params: businessParamsSchema,
      query: activityQuerySchema,
    }),

    adminOnly,

    controller.activity
  )

  router.get(
    '/:businessId/analytics',

    authenticate,

    validate({
      params: businessParamsSchema,
      query: analyticsQuerySchema,
    }),

    adminOnly,

    controller.analytics
  )

  return router
}