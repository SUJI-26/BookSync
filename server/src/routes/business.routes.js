
import { Router } from 'express'

import {
  create,
  list,
  details,
  mine,
  update,
  addMember,
  members,
} from '../controllers/business.controller.js'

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
  createBusinessSchema,
  updateBusinessSchema,
  businessParamsSchema,
  listBusinessesSchema,
  addStaffMembershipSchema,
} from '../validators/business.validator.js'

export function createBusinessRouter() {
  const router = Router()

  router.use(requireTrustedOrigin)

  const adminOnly = requireBusinessRole(
    BUSINESS_ROLES.ADMIN
  )

  // Public business discovery
  router.get(
    '/',
    validate({ query: listBusinessesSchema }),
    list
  )

  // Business registration
  router.post(
    '/',
    authenticate,
    validate({ body: createBusinessSchema }),
    create
  )

  // Must appear before /:businessId
  router.get(
    '/mine',
    authenticate,
    (req, res, next) => {
      res.setHeader('Cache-Control', 'no-store')
      next()
    },
    mine
  )

  // Public business details
  router.get(
    '/:businessId',
    validate({ params: businessParamsSchema }),
    details
  )

  // Admin business profile management
  router.patch(
    '/:businessId',
    authenticate,
    validate({
      params: businessParamsSchema,
      body: updateBusinessSchema,
    }),
    adminOnly,
    update
  )

  // Business membership listing
  router.get(
    '/:businessId/memberships',
    authenticate,
    validate({ params: businessParamsSchema }),
    adminOnly,
    (req, res, next) => {
      res.setHeader('Cache-Control', 'no-store')
      next()
    },
    members
  )

  // Add registered user as staff member
  router.post(
    '/:businessId/memberships',
    authenticate,
    validate({
      params: businessParamsSchema,
      body: addStaffMembershipSchema,
    }),
    adminOnly,
    addMember
  )

  return router
}
