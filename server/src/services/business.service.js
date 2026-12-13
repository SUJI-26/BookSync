
import mongoose from 'mongoose'

import { Business } from '../models/Business.js'
import { Membership } from '../models/Membership.js'
import { User } from '../models/User.js'

import {
  SchedulingGuard,
} from '../models/SchedulingGuard.js'

import {
  BUSINESS_ROLES,
} from '../constants/business.js'

import { ApiError } from '../utils/ApiError.js'

import {
  assertNoFutureReservations,
} from './scheduleProtection.service.js'

export function publicBusiness(business) {
  return {
    id: String(business._id),
    name: business.name,
    slug: business.slug,
    category: business.category,
    description: business.description,
    address: business.address,
    timezone: business.timezone,
    currency: business.currency,
    operatingHours: business.operatingHours,
    settings: business.settings,
    createdAt: business.createdAt,
  }
}

export async function createBusiness(userId, input) {
  try {
    return await mongoose.connection.transaction(
      async session => {
        const [business] = await Business.create(
          [{
            ...input,
            ownerId: userId,
          }],
          { session }
        )

        await Membership.create(
          [{
            businessId: business._id,
            userId,
            role: BUSINESS_ROLES.ADMIN,
          }],
          { session }
        )

        await SchedulingGuard.create(
          [{
            businessId: business._id,
            version: 0,
          }],
          { session }
        )

        return {
          business: publicBusiness(business),
          role: BUSINESS_ROLES.ADMIN,
        }
      }
    )
  } catch (error) {
    if (error.code === 11000) {
      throw ApiError.conflict(
        'Business identifier already exists',
        'BUSINESS_ALREADY_EXISTS'
      )
    }

    throw error
  }
}

export async function listBusinesses(query) {
  const {
    page,
    limit,
    search,
    category,
  } = query

  const filter = {
    isActive: true,
  }

  if (category) {
    filter.category = category
  }

  if (search) {
    const escaped = search.replace(
      /[.*+?^${}()|[\]\\]/g,
      '\\$&'
    )

    filter.$or = [
      {
        name: {
          $regex: escaped,
          $options: 'i',
        },
      },
      {
        'address.city': {
          $regex: escaped,
          $options: 'i',
        },
      },
    ]
  }

  const [businesses, total] = await Promise.all([
    Business.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    Business.countDocuments(filter),
  ])

  return {
    data: businesses.map(publicBusiness),
    pagination: {
      page,
      limit,
      total,
    },
  }
}

export async function getBusiness(businessId) {
  const business = await Business.findOne({
    _id: businessId,
    isActive: true,
  }).lean()

  if (!business) {
    throw ApiError.notFound(
      'Business not found'
    )
  }

  return publicBusiness(business)
}

export async function getMyBusinesses(userId) {
  const memberships = await Membership.find({
    userId,
    isActive: true,
  })
    .populate({
      path: 'businessId',
      match: { isActive: true },
    })
    .sort({ createdAt: -1 })
    .lean()

  return memberships
    .filter(item => item.businessId)
    .map(item => ({
      business: publicBusiness(item.businessId),
      role: item.role,
      membershipId: String(item._id),
    }))
}

export async function updateBusiness(
  tenant,
  input
) {
  const { businessId, userId } = tenant

  return mongoose.connection.transaction(
    async session => {
      const guard = await SchedulingGuard.updateOne(
        { businessId },
        { $inc: { version: 1 } },
        { session }
      )

      if (!guard.matchedCount) {
        throw new Error(
          'Business scheduling guard is missing'
        )
      }

      const membership = await Membership.exists({
        businessId,
        userId,
        role: BUSINESS_ROLES.ADMIN,
        isActive: true,
      }).session(session)

      if (!membership) {
        throw ApiError.forbidden()
      }
      const { settings, ...profile } = input

if (input.operatingHours) {
  await assertNoFutureReservations({
    businessId,
    session,
  })
}

      const updates = { ...profile }

      if (settings) {
        for (const [key, value] of Object.entries(settings)) {
          updates[`settings.${key}`] = value
        }
      }

      if (Object.keys(updates).length === 0) {
        throw ApiError.badRequest(
          'No changes provided'
        )
      }

      const business = await Business.findOneAndUpdate(
        {
          _id: businessId,
          isActive: true,
        },
        {
          $set: updates,
        },
        {
          returnDocument: 'after',
          runValidators: true,
          session,
        }
      )

      if (!business) {
        throw ApiError.notFound(
          'Business not found'
        )
      }

      return publicBusiness(business)
    }
  )
}

export async function addStaffMembership(
  tenant,
  input
) {
  const user = await User.findOne({
    email: input.email,
    isActive: true,
  })

  if (!user) {
    throw ApiError.notFound(
      'An active registered user is required'
    )
  }

  try {
    const membership = await Membership.create({
      businessId: tenant.businessId,
      userId: user._id,
      role: BUSINESS_ROLES.STAFF,
    })

    return {
      id: String(membership._id),
      businessId: String(membership.businessId),
      userId: String(user._id),
      fullName: user.fullName,
      email: user.email,
      role: membership.role,
      isActive: membership.isActive,
    }
  } catch (error) {
    if (error.code === 11000) {
      throw ApiError.conflict(
        'User is already a business member',
        'MEMBERSHIP_ALREADY_EXISTS'
      )
    }

    throw error
  }
}

export async function listMembers(businessId) {
  const memberships = await Membership.find({
    businessId,
    isActive: true,
  })
    .populate({
      path: 'userId',
      select: 'fullName email isActive',
    })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean()

  return memberships
    .filter(item => item.userId)
    .map(item => ({
      id: String(item._id),
      userId: String(item.userId._id),
      fullName: item.userId.fullName,
      email: item.userId.email,
      role: item.role,
      isActive: item.isActive && item.userId.isActive,
    }))
}
