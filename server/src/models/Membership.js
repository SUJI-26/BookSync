
import mongoose from 'mongoose'

import {
  BUSINESS_ROLES,
} from '../constants/business.js'

const membershipSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    role: {
      type: String,
      enum: Object.values(BUSINESS_ROLES),
      required: true,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'memberships',
  }
)

membershipSchema.index(
  { businessId: 1, userId: 1 },
  { unique: true }
)

membershipSchema.index({
  userId: 1,
  isActive: 1,
})

export const Membership = mongoose.model(
  'Membership',
  membershipSchema
)
