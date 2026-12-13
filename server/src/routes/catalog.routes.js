
import { Router } from 'express'

import * as controller from '../controllers/catalog.controller.js'

import { authenticate } from '../middleware/authenticate.js'
import { requireTrustedOrigin } from '../middleware/csrf.js'
import { requireBusinessRole } from '../middleware/tenant.js'
import { validate } from '../middleware/validate.js'

import { BUSINESS_ROLES } from '../constants/business.js'

import {
  businessParamsSchema,
} from '../validators/business.validator.js'

import {
  createServiceSchema,
  updateServiceSchema,
  resourceParamsSchema,
  blockParamsSchema,
  createStaffSchema,
  updateStaffSchema,
  availabilitySchema,
  createBlockSchema,
  listStaffSchema,
} from '../validators/catalog.validator.js'

export function createCatalogRouter() {
  const router = Router()

  const adminOnly = requireBusinessRole(
    BUSINESS_ROLES.ADMIN
  )

  const staffOnly = requireBusinessRole(
    BUSINESS_ROLES.STAFF
  )

  const scheduleAccess = requireBusinessRole(
    BUSINESS_ROLES.ADMIN,
    BUSINESS_ROLES.STAFF
  )

  router.use(requireTrustedOrigin)

  router.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store')
    next()
  })

  // PUBLIC SERVICES

  router.get(
    '/:businessId/services',
    validate({
      params: businessParamsSchema,
    }),
    controller.listServices
  )

  // ADMIN SERVICE MANAGEMENT

  router.get(
    '/:businessId/services/manage',
    authenticate,
    validate({
      params: businessParamsSchema,
    }),
    adminOnly,
    controller.manageServices
  )

  router.post(
    '/:businessId/services',
    authenticate,
    validate({
      params: businessParamsSchema,
      body: createServiceSchema,
    }),
    adminOnly,
    controller.createService
  )

  router.patch(
    '/:businessId/services/:id',
    authenticate,
    validate({
      params: resourceParamsSchema,
      body: updateServiceSchema,
    }),
    adminOnly,
    controller.updateService
  )

  router.delete(
    '/:businessId/services/:id',
    authenticate,
    validate({
      params: resourceParamsSchema,
    }),
    adminOnly,
    controller.deactivateService
  )

  // PUBLIC STAFF DISCOVERY

  router.get(
    '/:businessId/staff',
    validate({
      params: businessParamsSchema,
      query: listStaffSchema,
    }),
    controller.listStaff
  )

  // ADMIN STAFF MANAGEMENT

  router.get(
    '/:businessId/staff/manage',
    authenticate,
    validate({
      params: businessParamsSchema,
    }),
    adminOnly,
    controller.manageStaff
  )

  router.get(
    '/:businessId/staff/mine',
    authenticate,
    validate({
      params: businessParamsSchema,
    }),
    staffOnly,
    controller.ownStaffProfile
  )

  router.post(
    '/:businessId/staff',
    authenticate,
    validate({
      params: businessParamsSchema,
      body: createStaffSchema,
    }),
    adminOnly,
    controller.createStaff
  )

  router.patch(
    '/:businessId/staff/:id',
    authenticate,
    validate({
      params: resourceParamsSchema,
      body: updateStaffSchema,
    }),
    adminOnly,
    controller.updateStaff
  )

  router.delete(
    '/:businessId/staff/:id',
    authenticate,
    validate({
      params: resourceParamsSchema,
    }),
    adminOnly,
    controller.deactivateStaff
  )

  // STAFF AVAILABILITY

  router.put(
    '/:businessId/staff/:id/availability',
    authenticate,
    validate({
      params: resourceParamsSchema,
      body: availabilitySchema,
    }),
    scheduleAccess,
    controller.updateAvailability
  )

  // AVAILABILITY EXCEPTIONS

  router.get(
    '/:businessId/staff/:id/blocks',
    authenticate,
    validate({
      params: resourceParamsSchema,
    }),
    scheduleAccess,
    controller.listBlocks
  )

  router.post(
    '/:businessId/staff/:id/blocks',
    authenticate,
    validate({
      params: resourceParamsSchema,
      body: createBlockSchema,
    }),
    scheduleAccess,
    controller.createBlock
  )

  router.delete(
    '/:businessId/staff/:id/blocks/:blockId',
    authenticate,
    validate({
      params: blockParamsSchema,
    }),
    scheduleAccess,
    controller.deleteBlock
  )

  return router
}
