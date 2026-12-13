
import { User } from '../models/User.js'
import { Session } from '../models/Session.js'

import { ApiError } from '../utils/ApiError.js'

import { ACCESS_COOKIE } from '../utils/cookies.js'
import { verifyAccessToken } from '../utils/tokens.js'

export async function authenticate(req, res, next) {
  const token = req.cookies?.[ACCESS_COOKIE]

  if (typeof token !== 'string') {
    throw ApiError.unauthorized()
  }

  let claims

  try {
    claims = verifyAccessToken(token)
  } catch {
    throw ApiError.unauthorized(
      'Invalid or expired access token'
    )
  }

  const session = await Session.exists({
    _id: claims.sid,
    userId: claims.sub,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })

  if (!session) {
    throw ApiError.unauthorized(
      'Session is no longer active'
    )
  }

  const user = await User.findById(claims.sub)

  if (!user || !user.isActive) {
    throw ApiError.unauthorized()
  }

  req.user = user

  req.auth = {
    userId: claims.sub,
    sessionId: claims.sid,
  }

  next()
}
