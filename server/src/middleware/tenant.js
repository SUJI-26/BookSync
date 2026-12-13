
import { Business } from '../models/Business.js'
import { Membership } from '../models/Membership.js'

import { ApiError } from '../utils/ApiError.js'

export function requireBusinessRole(...allowedRoles) {
  return async (req, res, next) => {
    const userId = req.auth?.userId

    const businessId =
      req.validated?.params?.businessId

    if (!userId) {
      throw ApiError.unauthorized()
    }

    if (!businessId) {
      throw ApiError.badRequest(
        'Business identifier is required'
      )
    }

    const membership = await Membership.findOne({
      businessId,
      userId,
      isActive: true,
    })

    if (
      !membership ||
      !allowedRoles.includes(membership.role)
    ) {
      throw ApiError.forbidden(
        'You do not have access to this business'
      )
    }

    const businessExists = await Business.exists({
      _id: businessId,
      isActive: true,
    })

    if (!businessExists) {
      throw ApiError.notFound(
        'Business not found'
      )
    }

    req.tenant = {
      businessId: String(businessId),
      userId: String(userId),
      role: membership.role,
      membershipId: String(membership._id),
    }

    next()
  }
}
