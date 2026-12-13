import mongoose from 'mongoose'

const { ObjectId } = mongoose.Schema.Types

const appointmentSchema = new mongoose.Schema(
  {
    businessId: {
      type: ObjectId,
      ref: 'Business',
      required: true,
      immutable: true,
    },

    customerId: {
      type: ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },

    staffId: {
      type: ObjectId,
      ref: 'StaffProfile',
      required: true,
    },

    serviceId: {
      type: ObjectId,
      ref: 'Service',
      required: true,
    },

    bookingReference: {
      type: String,
      required: true,
      unique: true,
    },

    startAt: {
      type: Date,
      required: true,
    },

    endAt: {
      type: Date,
      required: true,
    },

    durationMinutes: {
      type: Number,
      required: true,
      min: 15,
      max: 180,
    },

    serviceName: {
      type: String,
      required: true,
    },

    priceMinor: {
      type: Number,
      required: true,
      min: 0,
    },

    status: {
      type: String,
      enum: [
        'CONFIRMED',
        'COMPLETED',
        'NO_SHOW',
        'CANCELLED',
        'RESCHEDULED',
      ],
      default: 'CONFIRMED',
    },

    source: {
      type: String,
      enum: ['DIRECT', 'WAITLIST'],
      default: 'DIRECT',
    },

    previousAppointmentId: {
      type: ObjectId,
      ref: 'Appointment',
    },

    offerId: {
      type: ObjectId,
      ref: 'AppointmentOffer',
    },

    cancelledAt: Date,

    cancellationReason: {
      type: String,
      maxlength: 250,
    },
  },
  {
    timestamps: true,
    collection: 'appointments',
  }
)

appointmentSchema.index({
  businessId: 1,
  staffId: 1,
  startAt: 1,
})

appointmentSchema.index({
  businessId: 1,
  customerId: 1,
  startAt: 1,
})

appointmentSchema.index({
  customerId: 1,
  startAt: -1,
})

appointmentSchema.index(
  { offerId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      offerId: { $type: 'objectId' },
    },
  }
)

export const Appointment = mongoose.model(
  'Appointment',
  appointmentSchema
)