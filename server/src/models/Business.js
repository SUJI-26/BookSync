
import mongoose from 'mongoose'

import {
  BUSINESS_CATEGORIES,
  DEFAULT_SETTINGS,
  defaultOperatingHours,
} from '../constants/business.js'

const operatingHourSchema = new mongoose.Schema(
  {
    day: {
      type: Number,
      required: true,
      min: 0,
      max: 6,
    },

    isOpen: {
      type: Boolean,
      required: true,
    },

    open: {
      type: String,
      required: true,
    },

    close: {
      type: String,
      required: true,
    },
  },
  { _id: false }
)

const settingsSchema = new mongoose.Schema(
  {
    slotIntervalMinutes: {
      type: Number,
      enum: [15],
      default: 15,
    },

    bookingWindowDays: {
      type: Number,
      min: 1,
      max: 90,
      default: 30,
    },

    minBookingNoticeMinutes: {
      type: Number,
      min: 0,
      max: 1440,
      default: 30,
    },

    cancellationNoticeMinutes: {
      type: Number,
      min: 0,
      max: 10080,
      default: 120,
    },

    offerValidityMinutes: {
      type: Number,
      min: 5,
      max: 60,
      default: 15,
    },

    waitlistMinNoticeMinutes: {
      type: Number,
      min: 0,
      max: 1440,
      default: 30,
    },
  },
  { _id: false }
)

const businessSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      immutable: true,
    },

    category: {
      type: String,
      enum: BUSINESS_CATEGORIES,
      required: true,
    },

    description: {
      type: String,
      maxlength: 1000,
      default: '',
    },

    address: {
      line1: {
        type: String,
        required: true,
        maxlength: 200,
      },

      city: {
        type: String,
        required: true,
        maxlength: 100,
      },

      state: {
        type: String,
        required: true,
        maxlength: 100,
      },

      postalCode: {
        type: String,
        required: true,
      },
    },

    timezone: {
      type: String,
      enum: ['Asia/Kolkata'],
      default: 'Asia/Kolkata',
    },

    currency: {
      type: String,
      enum: ['INR'],
      default: 'INR',
    },

    operatingHours: {
      type: [operatingHourSchema],
      default: defaultOperatingHours,
    },

    settings: {
      type: settingsSchema,
      default: () => ({ ...DEFAULT_SETTINGS }),
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'businesses',
  }
)

businessSchema.index({
  isActive: 1,
  category: 1,
  createdAt: -1,
})

businessSchema.index({ ownerId: 1 })

export const Business = mongoose.model(
  'Business',
  businessSchema
)
