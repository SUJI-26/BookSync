
import mongoose from 'mongoose'

const exceptionSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      immutable: true,
    },

    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StaffProfile',
      required: true,
      immutable: true,
    },

    startAt: {
      type: Date,
      required: true,
    },

    endAt: {
      type: Date,
      required: true,
    },

    type: {
      type: String,
      enum: ['LEAVE', 'BREAK', 'BLOCK'],
      required: true,
    },

    reason: {
      type: String,
      maxlength: 250,
      default: '',
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'availabilityExceptions',
  }
)

exceptionSchema.index({
  businessId: 1,
  staffId: 1,
  startAt: 1,
  endAt: 1,
})

export const AvailabilityException = mongoose.model(
  'AvailabilityException',
  exceptionSchema
)
