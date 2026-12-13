import mongoose from 'mongoose'

const { ObjectId } = mongoose.Schema.Types

const waitlistSchema = new mongoose.Schema(
  {
    businessId: {
      type: ObjectId,
      ref: 'Business',
      required: true,
    },

    customerId: {
      type: ObjectId,
      ref: 'User',
      required: true,
    },

    serviceId: {
      type: ObjectId,
      ref: 'Service',
      required: true,
    },

    staffId: {
      type: ObjectId,
      ref: 'StaffProfile',
      default: null,
    },

    date: {
      type: String,
      required: true,
    },

    earliestStartAt: {
      type: Date,
      required: true,
    },

    latestStartAt: {
      type: Date,
      required: true,
    },

    status: {
      type: String,
      enum: [
        'WAITING',
        'OFFERED',
        'BOOKED',
        'WITHDRAWN',
        'DECLINED',
        'EXPIRED',
      ],
      default: 'WAITING',
    },

    active: {
      type: Boolean,
      default: true,
    },

    currentOfferId: {
      type: ObjectId,
      ref: 'AppointmentOffer',
    },
  },
  {
    timestamps: true,
    collection: 'waitlistEntries',
  }
)

waitlistSchema.index(
  {
    businessId: 1,
    customerId: 1,
    serviceId: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      active: true,
    },
  }
)

waitlistSchema.index({
  businessId: 1,
  serviceId: 1,
  status: 1,
  date: 1,
  createdAt: 1,
  _id: 1,
})

waitlistSchema.index({
  customerId: 1,
  createdAt: -1,
})

waitlistSchema.index({
  status: 1,
  latestStartAt: 1,
})

export const WaitlistEntry = mongoose.model(
  'WaitlistEntry',
  waitlistSchema
)