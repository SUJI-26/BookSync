
import mongoose from 'mongoose'

import { Business } from '../models/Business.js'
import { Membership } from '../models/Membership.js'
import { SchedulingGuard } from '../models/SchedulingGuard.js'

import { ApiError } from '../utils/ApiError.js'
import { BUSINESS_ROLES } from '../constants/business.js'

export async function withSchedulingGuard(
  tenant,
  operation,
  allowedRoles = [BUSINESS_ROLES.ADMIN]
) {
  return mongoose.connection.transaction(
    async session => {
      // Acquire the guard before reading scheduling data.
      const result = await SchedulingGuard.updateOne(
        { businessId: tenant.businessId },
        { $inc: { version: 1 } },
        { session }
      )

      if (!result.matchedCount) {
        throw ApiError.notFound(
          'Business scheduling guard not found'
        )
      }

      // Recheck authorization inside the transaction.
      const membership = await Membership.findOne({
        businessId: tenant.businessId,
        userId: tenant.userId,
        isActive: true,
        role: { $in: allowedRoles },
      }).session(session)

      if (!membership) {
        throw ApiError.forbidden()
      }

      const business = await Business.findOne({
        _id: tenant.businessId,
        isActive: true,
      }).session(session)

      if (!business) {
        throw ApiError.notFound('Business not found')
      }

      return operation(session, business, membership)
    }
  )
}
