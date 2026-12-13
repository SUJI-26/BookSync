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
  joinWaitlistSchema,
  waitlistParamsSchema,
} from '../validators/waitlist.validator.js'

import * as controller from '../controllers/waitlist.controller.js'

function noCache(req, res, next) {
  res.setHeader('Cache-Control', 'no-store')

  next()
}

export function createWaitlistRouter() {
  const router = Router()

  router.use(requireTrustedOrigin)
  router.use(noCache)

  const adminOnly = requireBusinessRole(
    'BUSINESS_ADMIN'
  )

  router.post(
    '/:businessId/waitlist',

    authenticate,

    validate({
      params: businessParamsSchema,
      body: joinWaitlistSchema,
    }),

    controller.join
  )

  router.get(
    '/:businessId/waitlist/manage',

    authenticate,

    validate({
      params: businessParamsSchema,
    }),

    adminOnly,

    controller.manage
  )

  router.post(
    '/:businessId/waitlist/:id/withdraw',

    authenticate,

    validate({
      params: waitlistParamsSchema,
    }),

    controller.withdraw
  )

  router.post(
    '/:businessId/offers/:id/accept',

    authenticate,

    validate({
      params: waitlistParamsSchema,
    }),

    controller.accept
  )

  router.post(
    '/:businessId/offers/:id/decline',

    authenticate,

    validate({
      params: waitlistParamsSchema,
    }),

    controller.decline
  )

  return router
}

export function createMyWaitlistRouter() {
  const router = Router()

  router.use(requireTrustedOrigin)
  router.use(noCache)

  router.get(
    '/waitlist',

    authenticate,

    controller.mine
  )

  router.get(
    '/offers',

    authenticate,

    controller.offers
  )

  return router
}