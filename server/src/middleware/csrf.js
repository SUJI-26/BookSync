
import { env } from '../config/env.js'
import { ApiError } from '../utils/ApiError.js'

const SAFE_METHODS = new Set([
  'GET',
  'HEAD',
  'OPTIONS',
])

export function requireTrustedOrigin(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next()
  }

  const expectedOrigin = new URL(
    env.CLIENT_URL
  ).origin

  const origin = req.get('Origin')

  if (!origin || origin !== expectedOrigin) {
    throw ApiError.forbidden(
      'Untrusted request origin'
    )
  }

  next()
}
