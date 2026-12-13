
import { ApiResponse } from '../utils/ApiResponse.js'

import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  setAuthCookies,
  clearAuthCookies,
} from '../utils/cookies.js'

import {
  registerUser,
  loginUser,
  refreshSession,
  logoutUser,
  publicUser,
  updateProfile,
} from '../services/auth.service.js'

export async function register(req, res) {
  const user = await registerUser(
    req.validated.body
  )

  return ApiResponse.created(res, {
    user,
  })
}

export async function login(req, res) {
  const result = await loginUser(
    req.validated.body
  )

  setAuthCookies(res, result)

  return ApiResponse.success(res, {
    user: result.user,
  })
}

export async function refresh(req, res) {
  const result = await refreshSession(
    req.cookies?.[REFRESH_COOKIE]
  )

  setAuthCookies(res, result)

  return ApiResponse.success(res, {
    user: result.user,
  })
}

export async function logout(req, res) {
  await logoutUser(
    req.cookies?.[REFRESH_COOKIE],
    req.cookies?.[ACCESS_COOKIE]
  )

  clearAuthCookies(res)

  return ApiResponse.success(res, {
    message: 'Logged out successfully',
  })
}

export function me(req, res) {
  return ApiResponse.success(res, {
    user: publicUser(req.user),
  })
}

export async function editProfile(req, res) {
  const user = await updateProfile(
    req.auth.userId,
    req.validated.body
  )

  return ApiResponse.success(res, {
    user,
  })
}
