import mongoose from 'mongoose'

const { ObjectId } = mongoose.Schema.Types

const idempotencySchema = new mongoose.Schema(
  {
    userId: {
      type: ObjectId,
      ref: 'User',
      required: true,
    },

    businessId: {
      type: ObjectId,
      ref: 'Business',
      required: true,
    },

    operation: {
      type: String,
      required: true,
    },

    key: {
      type: String,
      required: true,
      maxlength: 128,
    },

    requestHash: {
      type: String,
      required: true,
    },

    response: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'idempotencyKeys',
  }
)

idempotencySchema.index(
  {
    userId: 1,
    businessId: 1,
    operation: 1,
    key: 1,
  },
  { unique: true }
)

export const IdempotencyKey = mongoose.model(
  'IdempotencyKey',
  idempotencySchema
)