
import mongoose from 'mongoose'

const workingHourSchema = new mongoose.Schema(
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

const breakSchema = new mongoose.Schema(
  {
    day: {
      type: Number,
      required: true,
      min: 0,
      max: 6,
    },

    start: {
      type: String,
      required: true,
    },

    end: {
      type: String,
      required: true,
    },
  },
  { _id: false }
)

const staffProfileSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      immutable: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },

    designation: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    serviceIds: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
    }],

    workingHours: {
      type: [workingHourSchema],
      required: true,
    },

    breakTimes: {
      type: [breakSchema],
      default: [],
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'staffProfiles',
  }
)

staffProfileSchema.index(
  { businessId: 1, userId: 1 },
  { unique: true }
)

staffProfileSchema.index({
  businessId: 1,
  isActive: 1,
  serviceIds: 1,
})

export const StaffProfile = mongoose.model(
  'StaffProfile',
  staffProfileSchema
)
