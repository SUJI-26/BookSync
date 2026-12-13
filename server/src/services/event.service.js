import { Notification } from '../models/Notification.js'
import { ActivityLog } from '../models/ActivityLog.js'

import {
  EVENT_MESSAGES,
} from '../utils/eventTypes.js'

export async function recordEvent({
  businessId,
  actorId = null,
  recipientId = null,
  action,
  entityType,
  entityId,
  session,
}) {
  if (!session?.inTransaction()) {
    throw new Error(
      'Business events require an active transaction'
    )
  }

  const content = EVENT_MESSAGES[action]

  if (!content) {
    throw new Error(`Unknown event type: ${action}`)
  }

  await ActivityLog.create(
    [{
      businessId,
      actorId,
      action,
      entityType,
      entityId,
    }],
    { session }
  )

  if (recipientId) {
    await Notification.create(
      [{
        businessId,
        userId: recipientId,

        type: action,
        title: content.title,
        message: content.message,

        entityType,
        entityId,
      }],
      { session }
    )
  }
}