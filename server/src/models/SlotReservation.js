import mongoose from 'mongoose'

const { ObjectId } = mongoose.Schema.Types

const reservationSchema = new mongoose.Schema(
  {
    businessId: {
      type: ObjectId,
      ref: 'Business',
      required: true,
    },

    staffId: {
      type: ObjectId,
      ref: 'StaffProfile',
      required: true,
    },

    blockStart: {
      type: Date,
      required: true,
      validate: value =>
        value.getTime() % 900000 === 0,
    },

    reservationType: {
      type: String,
      enum: ['BOOKING', 'HOLD'],
      required: true,
    },

    appointmentId: {
      type: ObjectId,
      ref: 'Appointment',
    },

    offerId: {
      type: ObjectId,
      ref: 'AppointmentOffer',
    },

    expiresAt: Date,
  },
  {
    timestamps: true,
    collection: 'slotReservations',
  }
)

reservationSchema.index(
  {
    businessId: 1,
    staffId: 1,
    blockStart: 1,
  },
  {
    unique: true,
    name: 'unique_staff_time_block',
  }
)

reservationSchema.index({
  appointmentId: 1,
})

reservationSchema.index({
  offerId: 1,
})

export const SlotReservation = mongoose.model(
  'SlotReservation',
  reservationSchema
)