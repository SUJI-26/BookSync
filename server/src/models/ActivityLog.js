import mongoose from 'mongoose'

const { ObjectId } = mongoose.Schema.Types

const activitySchema = new mongoose.Schema(
  {
    businessId: {
      type: ObjectId,
      ref: 'Business',
      required: true,
      immutable: true,
    },

    actorId: {
      type: ObjectId,
      ref: 'User',
      default: null,
      immutable: true,
    },

    action: {
      type: String,
      required: true,
      immutable: true,
    },

    entityType: {
      type: String,
      required: true,
      immutable: true,
    },

    entityId: {
      type: ObjectId,
      required: true,
      immutable: true,
    },
  },
  {
    timestamps: true,
    collection: 'activityLogs',
  }
)

activitySchema.index({
  businessId: 1,
  createdAt: -1,
  _id: -1,
})

activitySchema.index({
  businessId: 1,
  action: 1,
  createdAt: -1,
})

export const ActivityLog = mongoose.model(
  'ActivityLog',
  activitySchema
)