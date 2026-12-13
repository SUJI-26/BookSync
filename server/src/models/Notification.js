import mongoose from 'mongoose'

const { ObjectId } = mongoose.Schema.Types

const notificationSchema = new mongoose.Schema(
  {
    businessId: {
      type: ObjectId,
      ref: 'Business',
      required: true,
    },

    userId: {
      type: ObjectId,
      ref: 'User',
      required: true,
    },

    type: {
      type: String,
      required: true,
    },

    title: {
      type: String,
      required: true,
    },

    message: {
      type: String,
      required: true,
    },

    entityId: {
      type: ObjectId,
      required: true,
    },

    entityType: {
      type: String,
      enum: ['APPOINTMENT', 'OFFER', 'WAITLIST'],
      required: true,
    },

    readAt: {
      type: Date,
      default: null,
    },

    dispatchedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'notifications',
  }
)

notificationSchema.index({
  userId: 1,
  createdAt: -1,
})

notificationSchema.index({
  userId: 1,
  readAt: 1,
})

notificationSchema.index({
  dispatchedAt: 1,
  createdAt: 1,
})

export const Notification = mongoose.model(
  'Notification',
  notificationSchema
)