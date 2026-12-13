
import { Router } from 'express'

import {
  register,
  login,
  refresh,
  logout,
  me,
} from '../controllers/auth.controller.js'

import { authenticate } from '../middleware/authenticate.js'
import { validate } from '../middleware/validate.js'
import { requireTrustedOrigin } from '../middleware/csrf.js'
import { createApiLimiter } from '../middleware/rateLimiter.js'

import {
  registerSchema,
  loginSchema,
} from '../validators/auth.validator.js'

export function createAuthRouter() {
  const router = Router()

  const credentialLimiter = createApiLimiter(20)

  router.use(requireTrustedOrigin)

  router.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store')
    next()
  })

  router.post(
    '/register',
    credentialLimiter,
    validate({ body: registerSchema }),
    register
  )

  router.post(
    '/login',
    credentialLimiter,
    validate({ body: loginSchema }),
    login
  )

  router.post('/refresh', refresh)

  router.post('/logout', logout)

  router.get('/me', authenticate, me)

  return router
}
