import { Notification } from '../models/Notification.js'
import { ApiError } from '../utils/ApiError.js'

function notificationView(item) {
  return {
    id: String(item._id),
    businessId: String(item.businessId),
    type: item.type,
    title: item.title,
    message: item.message,
    entityType: item.entityType,
    entityId: String(item.entityId),
    readAt: item.readAt,
    createdAt: item.createdAt,
  }
}

export async function listNotifications(userId, input) {
  const { page, limit, unread } = input

  const filter = { userId }

  if (unread) {
    filter.readAt = null
  }

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    Notification.countDocuments(filter),

    Notification.countDocuments({
      userId,
      readAt: null,
    }),
  ])

  return {
    items: items.map(notificationView),
    total,
    unreadCount,
    page,
    limit,
  }
}

export async function markNotificationRead(
  userId,
  notificationId
) {
  const filter = {
    _id: notificationId,
    userId,
  }

  await Notification.updateOne(
    {
      ...filter,
      readAt: null,
    },
    {
      $set: {
        readAt: new Date(),
      },
    }
  )

  const item = await Notification.findOne(
    filter
  ).lean()

  if (!item) {
    throw ApiError.notFound(
      'Notification not found'
    )
  }

  return notificationView(item)
}

export async function markAllNotificationsRead(userId) {
  const result = await Notification.updateMany(
    {
      userId,
      readAt: null,
    },
    {
      $set: {
        readAt: new Date(),
      },
    }
  )

  return {
    updatedCount: result.modifiedCount,
  }
}