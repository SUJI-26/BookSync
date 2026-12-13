
import { Business } from '../models/Business.js'
import { User } from '../models/User.js'
import { Membership } from '../models/Membership.js'
import { Service } from '../models/Service.js'
import { StaffProfile } from '../models/StaffProfile.js'

import {
  AvailabilityException,
} from '../models/AvailabilityException.js'

import {
  withSchedulingGuard,
} from './schedulingGuard.service.js'

import { BUSINESS_ROLES } from '../constants/business.js'
import { ApiError } from '../utils/ApiError.js'

import {
  assertNoFutureReservations,
  assertServiceCanDeactivate,
  assertNoBlockConflict,
} from './scheduleProtection.service.js'

const ADMIN = BUSINESS_ROLES.ADMIN
const STAFF = BUSINESS_ROLES.STAFF

const SCHEDULE_ROLES = [ADMIN, STAFF]

// RESPONSE UTILITIES

function serviceView(service) {
  return {
    id: String(service._id),
    businessId: String(service.businessId),
    name: service.name,
    description: service.description,
    category: service.category,
    durationMinutes: service.durationMinutes,
    priceMinor: service.priceMinor,
    isActive: service.isActive,
  }
}

function staffView(profile, privateFields = false) {
  const result = {
    id: String(profile._id),
    businessId: String(profile.businessId),
    fullName: profile.userId?.fullName || 'Staff member',
    designation: profile.designation,
    serviceIds: profile.serviceIds.map(String),
    isActive: profile.isActive,
  }

  if (privateFields) {
    result.userId = String(
      profile.userId?._id || profile.userId
    )

    result.workingHours = profile.workingHours
    result.breakTimes = profile.breakTimes
  }

  return result
}

// INTERNAL HELPERS

async function requireActiveBusiness(businessId) {
  const exists = await Business.exists({
    _id: businessId,
    isActive: true,
  })

  if (!exists) {
    throw ApiError.notFound('Business not found')
  }
}

async function verifyServices(
  businessId,
  serviceIds,
  session
) {
  const count = await Service.countDocuments({
    _id: { $in: serviceIds },
    businessId,
    isActive: true,
  }).session(session)

  if (count !== serviceIds.length) {
    throw ApiError.validation(
      'One or more services are unavailable in this business'
    )
  }
}

async function findStaff(
  businessId,
  staffId,
  session
) {
  const query = StaffProfile.findOne({
    _id: staffId,
    businessId,
    isActive: true,
  })

  if (session) query.session(session)

  const profile = await query

  if (!profile) {
    throw ApiError.notFound('Staff profile not found')
  }

  return profile
}

function ensureStaffAccess(profile, tenant, role) {
  if (
    role !== ADMIN &&
    String(profile.userId) !== String(tenant.userId)
  ) {
    throw ApiError.forbidden(
      'You can manage only your own schedule'
    )
  }
}

// ==========================================
// SERVICES
// ==========================================

export async function createService(tenant, input) {
  return withSchedulingGuard(
    tenant,
    async session => {
      const [service] = await Service.create(
        [{
          ...input,
          businessId: tenant.businessId,
        }],
        { session }
      )

      return serviceView(service)
    }
  )
}

export async function listServices(
  businessId,
  includeInactive = false
) {
  await requireActiveBusiness(businessId)

  const filter = { businessId }

  if (!includeInactive) {
    filter.isActive = true
  }

  const services = await Service.find(filter)
    .sort({ name: 1, _id: 1 })
    .limit(100)
    .lean()

  return services.map(serviceView)
}

export async function updateService(
  tenant,
  id,
  input
) {
  return withSchedulingGuard(
    tenant,
    async session => {
      const service = await Service.findOneAndUpdate(
        {
          _id: id,
          businessId: tenant.businessId,
          isActive: true,
        },
        { $set: input },
        {
          session,
          runValidators: true,
          returnDocument: 'after',
        }
      )

      if (!service) {
        throw ApiError.notFound('Service not found')
      }

      return serviceView(service)
    }
  )
}

export async function deactivateService(tenant, id) {
  return withSchedulingGuard(
    tenant,
    async session => {

      // PROTECTION 1:
      // Prevent deactivation when appointments or holds exist.

      await assertServiceCanDeactivate({
        businessId: tenant.businessId,
        serviceId: id,
        session,
      })

      const service = await Service.findOneAndUpdate(
        {
          _id: id,
          businessId: tenant.businessId,
        },
        { $set: { isActive: false } },
        {
          session,
          returnDocument: 'after',
        }
      )

      if (!service) {
        throw ApiError.notFound('Service not found')
      }

      // Remove inactive service assignments.

      await StaffProfile.updateMany(
        { businessId: tenant.businessId },
        { $pull: { serviceIds: service._id } },
        { session }
      )

      return serviceView(service)
    }
  )
}

// ==========================================
// STAFF PROFILES
// ==========================================

export async function createStaff(tenant, input) {
  try {
    return await withSchedulingGuard(
      tenant,
      async (session, business) => {
        const membership = await Membership.exists({
          businessId: tenant.businessId,
          userId: input.userId,
          role: STAFF,
          isActive: true,
        }).session(session)

        const user = await User.findOne({
          _id: input.userId,
          isActive: true,
        }).session(session)

        if (!membership || !user) {
          throw ApiError.validation(
            'An active staff membership is required'
          )
        }

        await verifyServices(
          tenant.businessId,
          input.serviceIds,
          session
        )

        const [profile] = await StaffProfile.create(
          [{
            businessId: tenant.businessId,
            userId: input.userId,
            designation: input.designation,
            serviceIds: input.serviceIds,

            workingHours: business.operatingHours.map(
              item => ({
                day: item.day,
                isOpen: item.isOpen,
                open: item.open,
                close: item.close,
              })
            ),

            breakTimes: [],
          }],
          { session }
        )

        return staffView({
          ...profile.toObject(),
          userId: user,
        }, true)
      }
    )
  } catch (error) {
    if (error.code === 11000) {
      throw ApiError.conflict(
        'Staff profile already exists',
        'STAFF_ALREADY_EXISTS'
      )
    }

    throw error
  }
}

export async function listStaff(
  businessId,
  query = {},
  includeInactive = false
) {
  await requireActiveBusiness(businessId)

  const filter = { businessId }

  if (!includeInactive) {
    const members = await Membership.find({
      businessId,
      role: STAFF,
      isActive: true,
    })
      .select('userId')
      .lean()

    filter.isActive = true

    filter.userId = {
      $in: members.map(member => member.userId),
    }

    filter['serviceIds.0'] = { $exists: true }
  }

  if (query.serviceId) {
    const service = await Service.exists({
      _id: query.serviceId,
      businessId,
      isActive: true,
    })

    if (!service) return []

    filter.serviceIds = query.serviceId
  }

  const profiles = await StaffProfile.find(filter)
    .populate({
      path: 'userId',
      select: 'fullName isActive',
    })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean()

  return profiles
    .filter(profile =>
      profile.userId &&
      (includeInactive || profile.userId.isActive)
    )
    .map(profile =>
      staffView(profile, includeInactive)
    )
}

export async function getOwnStaffProfile(tenant) {
  const profile = await StaffProfile.findOne({
    businessId: tenant.businessId,
    userId: tenant.userId,
    isActive: true,
  })
    .populate('userId', 'fullName')
    .lean()

  if (!profile) {
    throw ApiError.notFound('Staff profile not found')
  }

  return staffView(profile, true)
}

export async function updateStaff(
  tenant,
  id,
  input
) {
  return withSchedulingGuard(
    tenant,
    async session => {
      const profile = await findStaff(
        tenant.businessId,
        id,
        session
      )

      if (input.serviceIds) {

        // PROTECTION 2:
        // Prevent service assignment changes when reservations exist.

        await assertNoFutureReservations({
          businessId: tenant.businessId,
          staffId: profile._id,
          session,
        })

        await verifyServices(
          tenant.businessId,
          input.serviceIds,
          session
        )
      }

      profile.set(input)

      await profile.save({ session })

      await profile.populate({
        path: 'userId',
        select: 'fullName',
        options: { session },
      })

      return staffView(profile, true)
    }
  )
}

export async function deactivateStaff(tenant, id) {
  return withSchedulingGuard(
    tenant,
    async session => {

      // PROTECTION 3:
      // Prevent staff deactivation with future reservations.

      await assertNoFutureReservations({
        businessId: tenant.businessId,
        staffId: id,
        session,
      })

      const profile = await StaffProfile.findOneAndUpdate(
        {
          _id: id,
          businessId: tenant.businessId,
        },
        { $set: { isActive: false } },
        {
          session,
          returnDocument: 'after',
        }
      )

      if (!profile) {
        throw ApiError.notFound('Staff profile not found')
      }

      return {
        id: String(profile._id),
        isActive: false,
      }
    }
  )
}

// ==========================================
// WORKING HOURS AND BREAKS
// ==========================================

export async function updateAvailability(
  tenant,
  id,
  input
) {
  return withSchedulingGuard(
    tenant,
    async (session, business, membership) => {
      const profile = await findStaff(
        tenant.businessId,
        id,
        session
      )

      ensureStaffAccess(
        profile,
        tenant,
        membership.role
      )

      // PROTECTION 4:
      // Prevent schedule changes when reservations exist.

      await assertNoFutureReservations({
        businessId: tenant.businessId,
        staffId: profile._id,
        session,
      })

      for (const hours of input.workingHours) {
        if (!hours.isOpen) continue

        const businessHours = business.operatingHours.find(
          item => item.day === hours.day
        )

        if (
          !businessHours?.isOpen ||
          hours.open < businessHours.open ||
          hours.close > businessHours.close
        ) {
          throw ApiError.validation(
            'Staff hours must be within business hours'
          )
        }
      }

      profile.workingHours = input.workingHours
      profile.breakTimes = input.breakTimes

      await profile.save({ session })

      await profile.populate({
        path: 'userId',
        select: 'fullName',
        options: { session },
      })

      return staffView(profile, true)
    },
    SCHEDULE_ROLES
  )
}

// ==========================================
// AVAILABILITY EXCEPTIONS
// ==========================================

export async function createBlock(
  tenant,
  id,
  input
) {
  return withSchedulingGuard(
    tenant,
    async (session, business, membership) => {
      const profile = await findStaff(
        tenant.businessId,
        id,
        session
      )

      ensureStaffAccess(
        profile,
        tenant,
        membership.role
      )

      if (input.startAt <= new Date()) {
        throw ApiError.validation(
          'Blocked period must start in the future'
        )
      }

      // PROTECTION 5:
      // Prevent leave or breaks from overlapping reservations.

      await assertNoBlockConflict({
        businessId: tenant.businessId,
        staffId: profile._id,
        startAt: input.startAt,
        endAt: input.endAt,
        session,
      })

      const existing = await AvailabilityException.exists({
        businessId: tenant.businessId,
        staffId: profile._id,
        startAt: { $lt: input.endAt },
        endAt: { $gt: input.startAt },
      }).session(session)

      if (existing) {
        throw ApiError.conflict(
          'Blocked period overlaps an existing exception',
          'BLOCK_OVERLAP'
        )
      }

      const [block] = await AvailabilityException.create(
        [{
          ...input,
          businessId: tenant.businessId,
          staffId: profile._id,
          createdBy: tenant.userId,
        }],
        { session }
      )

      return block
    },
    SCHEDULE_ROLES
  )
}

export async function listBlocks(tenant, id) {
  const profile = await findStaff(
    tenant.businessId,
    id
  )

  ensureStaffAccess(profile, tenant, tenant.role)

  return AvailabilityException.find({
    businessId: tenant.businessId,
    staffId: profile._id,
    endAt: { $gt: new Date() },
  })
    .sort({ startAt: 1 })
    .limit(100)
    .lean()
}

export async function deleteBlock(
  tenant,
  id,
  blockId
) {
  return withSchedulingGuard(
    tenant,
    async (session, business, membership) => {
      const profile = await findStaff(
        tenant.businessId,
        id,
        session
      )

      ensureStaffAccess(
        profile,
        tenant,
        membership.role
      )

      const block = await AvailabilityException.findOneAndDelete(
        {
          _id: blockId,
          businessId: tenant.businessId,
          staffId: profile._id,
          startAt: { $gt: new Date() },
        },
        { session }
      )

      if (!block) {
        throw ApiError.notFound(
          'Future blocked period not found'
        )
      }

      return { deleted: true }
    },
    SCHEDULE_ROLES
  )
}
