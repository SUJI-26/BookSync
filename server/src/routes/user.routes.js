
import { Router } from 'express'

import { authenticate } from '../middleware/authenticate.js'
import { requireTrustedOrigin } from '../middleware/csrf.js'
import { validate } from '../middleware/validate.js'

import { editProfile } from '../controllers/auth.controller.js'

import {
  updateProfileSchema,
} from '../validators/auth.validator.js'

export function createUserRouter() {
  const router = Router()

  router.use(requireTrustedOrigin)

  router.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store')
    next()
  })

  router.patch(
    '/me',
    authenticate,
    validate({ body: updateProfileSchema }),
    editProfile
  )

  return router
}
