
import jwt from 'jsonwebtoken'
import { randomBytes, createHash } from 'node:crypto'

import { env } from '../config/env.js'

export const ACCESS_TTL_MS = 15 * 60 * 1000

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000

export function createAccessToken(userId, sessionId) {
  return jwt.sign(
    {
      sid: String(sessionId),
    },
    env.JWT_SECRET,
    {
      subject: String(userId),
      algorithm: 'HS256',
      expiresIn: '15m',
      issuer: 'booksync-api',
      audience: 'booksync-web',
    }
  )
}

export function verifyAccessToken(token) {
  const claims = jwt.verify(token, env.JWT_SECRET, {
    algorithms: ['HS256'],
    issuer: 'booksync-api',
    audience: 'booksync-web',
  })

  const objectId = /^[a-fA-F0-9]{24}$/

  if (
    typeof claims !== 'object' ||
    !objectId.test(claims.sub || '') ||
    !objectId.test(claims.sid || '')
  ) {
    throw new Error('Invalid access token claims')
  }

  return claims
}

export function createRefreshToken() {
  return randomBytes(32).toString('hex')
}

export function hashToken(token) {
  return createHash('sha256')
    .update(token)
    .digest('hex')
}

export function isRefreshToken(token) {
  return (
    typeof token === 'string' &&
    /^[a-f0-9]{64}$/.test(token)
  )
}
