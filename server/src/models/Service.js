
import mongoose from 'mongoose'

const serviceSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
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

    description: {
      type: String,
      maxlength: 500,
      default: '',
    },

    category: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'General',
    },

    durationMinutes: {
      type: Number,
      required: true,
      min: 15,
      max: 180,
      validate: value => value % 15 === 0,
    },

    priceMinor: {
      type: Number,
      required: true,
      min: 0,
      max: 100000000,
      validate: Number.isInteger,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'services',
  }
)

serviceSchema.index({
  businessId: 1,
  isActive: 1,
  name: 1,
})

export const Service = mongoose.model(
  'Service',
  serviceSchema
)
