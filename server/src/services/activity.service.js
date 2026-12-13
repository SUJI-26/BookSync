import { ActivityLog } from '../models/ActivityLog.js'

export async function listActivityLogs(
  businessId,
  input
) {
  const { page, limit, action } = input

  const filter = { businessId }

  if (action) {
    filter.action = action
  }

  const [items, total] = await Promise.all([
    ActivityLog.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    ActivityLog.countDocuments(filter),
  ])

  return {
    data: items.map(item => ({
      id: String(item._id),

      actorId: item.actorId
        ? String(item.actorId)
        : null,

      action: item.action,

      entityType: item.entityType,

      entityId: String(item.entityId),

      createdAt: item.createdAt,
    })),

    pagination: {
      page,
      limit,
      total,
    },
  }
}