import { ApiResponse } from '../utils/ApiResponse.js'

import {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '../services/notification.service.js'

import {
  listActivityLogs,
} from '../services/activity.service.js'

import {
  getBusinessAnalytics,
} from '../services/analytics.service.js'

export async function notifications(req, res) {
  const result = await listNotifications(
    req.auth.userId,
    req.validated.query
  )

  return ApiResponse.success(res, result)
}

export async function readNotification(req, res) {
  const result = await markNotificationRead(
    req.auth.userId,
    req.validated.params.id
  )

  return ApiResponse.success(res, result)
}

export async function readAllNotifications(req, res) {
  const result = await markAllNotificationsRead(
    req.auth.userId
  )

  return ApiResponse.success(res, result)
}

export async function activity(req, res) {
  const result = await listActivityLogs(
    req.tenant.businessId,
    req.validated.query
  )

  return ApiResponse.paginated(
    res,
    result.data,
    result.pagination
  )
}

export async function analytics(req, res) {
  const result = await getBusinessAnalytics(
    req.tenant.businessId,
    req.validated.query
  )

  return ApiResponse.success(res, result)
}