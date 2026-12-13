import mongoose from 'mongoose'

const { ObjectId } = mongoose.Schema.Types

const offerSchema = new mongoose.Schema(
  {
    businessId: {
      type: ObjectId,
      ref: 'Business',
      required: true,
    },

    waitlistEntryId: {
      type: ObjectId,
      ref: 'WaitlistEntry',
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
      required: true,
    },

    serviceName: {
      type: String,
      required: true,
    },

    durationMinutes: {
      type: Number,
      required: true,
      min: 15,
      max: 180,
    },

    priceMinor: {
      type: Number,
      required: true,
      min: 0,
    },

    startAt: {
      type: Date,
      required: true,
    },

    endAt: {
      type: Date,
      required: true,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    status: {
      type: String,
      enum: [
        'PENDING',
        'ACCEPTED',
        'DECLINED',
        'EXPIRED',
      ],
      default: 'PENDING',
    },

    closedAt: Date,

    appointmentId: {
      type: ObjectId,
      ref: 'Appointment',
    },
  },
  {
    timestamps: true,
    collection: 'appointmentOffers',
  }
)

offerSchema.index({
  status: 1,
  expiresAt: 1,
})

offerSchema.index({
  customerId: 1,
  createdAt: -1,
})

offerSchema.index(
  { waitlistEntryId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: 'PENDING',
    },
  }
)

export const AppointmentOffer = mongoose.model(
  'AppointmentOffer',
  offerSchema
)