
import { env } from '../config/env.js'

import { ACCESS_TTL_MS } from './tokens.js'

export const ACCESS_COOKIE = 'booksync_access'
export const REFRESH_COOKIE = 'booksync_refresh'

function cookieOptions(path) {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path,
  }
}

export function setAuthCookies(res, tokens) {
  const remainingTime = Math.max(
    0,
    new Date(tokens.expiresAt).getTime() - Date.now()
  )

  res.cookie(ACCESS_COOKIE, tokens.accessToken, {
    ...cookieOptions('/api/v1'),
    maxAge: Math.min(ACCESS_TTL_MS, remainingTime),
  })

  res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
    ...cookieOptions('/api/v1/auth'),
    maxAge: remainingTime,
  })
}

export function clearAuthCookies(res) {
  res.clearCookie(
    ACCESS_COOKIE,
    cookieOptions('/api/v1')
  )

  res.clearCookie(
    REFRESH_COOKIE,
    cookieOptions('/api/v1/auth')
  )
}
