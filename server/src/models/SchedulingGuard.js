import mongoose from 'mongoose'

const schedulingGuardSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      unique: true,
    },

    version: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    collection: 'schedulingGuards',
  }
)

export const SchedulingGuard = mongoose.model(
  'SchedulingGuard',
  schedulingGuardSchema
)