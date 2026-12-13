import { api } from './api.js'

export async function getNotifications(
  page = 1,
  limit = 20,
  unread = false
) {
  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    unread: String(unread),
  })

  const response = await api(
    `/me/notifications?${query}`
  )

  if (!Array.isArray(response.data?.items)) {
    throw new Error(
      'Unexpected notification response'
    )
  }

  return response.data
}

export async function markAsRead(id) {
  return api(`/me/notifications/${id}/read`, {
    method: 'PATCH',
  })
}

export async function markAllAsRead() {
  return api('/me/notifications/read-all', {
    method: 'PATCH',
  })
}