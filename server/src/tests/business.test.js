
import express from 'express'
import request from 'supertest'

import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
} from 'vitest'

vi.mock('../config/env.js', () => ({
  env: {
    NODE_ENV: 'test',
    CLIENT_URL: 'http://localhost:5173',
  },
}))

vi.mock('../middleware/authenticate.js', () => ({
  authenticate: (req, res, next) => {
    if (req.get('X-Test-User') === 'authenticated') {
      req.auth = {
        userId: '507f1f77bcf86cd799439011',
      }

      return next()
    }

    return res.status(401).json({
      success: false,
    })
  },
}))

vi.mock('../models/Business.js', () => ({
  Business: {
    exists: vi.fn(),
  },
}))

vi.mock('../models/Membership.js', () => ({
  Membership: {
    findOne: vi.fn(),
  },
}))

vi.mock('../services/business.service.js', () => ({
  createBusiness: vi.fn(),
  listBusinesses: vi.fn(),
  getBusiness: vi.fn(),
  getMyBusinesses: vi.fn(),
  updateBusiness: vi.fn(),
  addStaffMembership: vi.fn(),
  listMembers: vi.fn(),
}))

import {
  createBusinessRouter,
} from '../routes/business.routes.js'

import {
  errorHandler,
  notFound,
} from '../middleware/errorHandler.js'

import {
  requestId,
} from '../middleware/requestId.js'

import { Business } from '../models/Business.js'
import { Membership } from '../models/Membership.js'

import {
  createBusiness,
  listBusinesses,
  updateBusiness,
  addStaffMembership,
} from '../services/business.service.js'

const ORIGIN = 'http://localhost:5173'
const USER_ID = '507f1f77bcf86cd799439011'
const BUSINESS_ID = '507f1f77bcf86cd799439012'
const MEMBERSHIP_ID = '507f1f77bcf86cd799439013'

const BASE = '/api/v1/businesses'

const businessInput = {
  name: 'Glow Salon',
  slug: 'glow-salon',
  category: 'SALON',
  address: {
    line1: 'Demo Street',
    city: 'Chennai',
    state: 'Tamil Nadu',
    postalCode: '600001',
  },
}

function createTestApp() {
  const app = express()

  app.use(requestId)
  app.use(express.json())

  app.use(BASE, createBusinessRouter())

  app.use(notFound)
  app.use(errorHandler)

  return app
}

beforeEach(() => {
  vi.resetAllMocks()

  Business.exists.mockResolvedValue({
    _id: BUSINESS_ID,
  })

  Membership.findOne.mockResolvedValue({
    _id: MEMBERSHIP_ID,
    businessId: BUSINESS_ID,
    userId: USER_ID,
    role: 'BUSINESS_ADMIN',
    isActive: true,
  })

  createBusiness.mockResolvedValue({
    business: {
      id: BUSINESS_ID,
      name: businessInput.name,
    },
    role: 'BUSINESS_ADMIN',
  })

  updateBusiness.mockResolvedValue({
    id: BUSINESS_ID,
    name: 'Updated Salon',
  })

  listBusinesses.mockResolvedValue({
    data: [],
    pagination: {
      page: 1,
      limit: 10,
      total: 0,
    },
  })

  addStaffMembership.mockResolvedValue({
    role: 'STAFF',
  })
})

describe('BookSync business management', () => {
  it('allows public business discovery', async () => {
    const res = await request(createTestApp())
      .get(BASE)
      .expect(200)

    expect(res.body.success).toBe(true)

    expect(res.body.pagination.total)
      .toBe(0)
  })

  it('creates a business for authenticated user', async () => {
    const res = await request(createTestApp())
      .post(BASE)
      .set('Origin', ORIGIN)
      .set('X-Test-User', 'authenticated')
      .send(businessInput)
      .expect(201)

    expect(res.body.data.role)
      .toBe('BUSINESS_ADMIN')

    expect(createBusiness.mock.calls[0][0])
      .toBe(USER_ID)
  })

  it('rejects unauthenticated business registration', async () => {
    await request(createTestApp())
      .post(BASE)
      .set('Origin', ORIGIN)
      .send(businessInput)
      .expect(401)

    expect(createBusiness)
      .not.toHaveBeenCalled()
  })

  it('rejects owner identity spoofing', async () => {
    await request(createTestApp())
      .post(BASE)
      .set('Origin', ORIGIN)
      .set('X-Test-User', 'authenticated')
      .send({
        ...businessInput,
        ownerId: BUSINESS_ID,
      })
      .expect(422)

    expect(createBusiness)
      .not.toHaveBeenCalled()
  })

  it('allows admin to update own business', async () => {
    await request(createTestApp())
      .patch(`${BASE}/${BUSINESS_ID}`)
      .set('Origin', ORIGIN)
      .set('X-Test-User', 'authenticated')
      .send({
        name: 'Updated Salon',
      })
      .expect(200)

    expect(Membership.findOne)
      .toHaveBeenCalledWith({
        businessId: BUSINESS_ID,
        userId: USER_ID,
        isActive: true,
      })

    expect(
      updateBusiness.mock.calls[0][0].businessId
    ).toBe(BUSINESS_ID)
  })

  it('rejects cross-tenant access', async () => {
    Membership.findOne.mockResolvedValue(null)

    await request(createTestApp())
      .patch(`${BASE}/${BUSINESS_ID}`)
      .set('Origin', ORIGIN)
      .set('X-Test-User', 'authenticated')
      .send({
        name: 'Unauthorized Update',
      })
      .expect(403)

    expect(updateBusiness)
      .not.toHaveBeenCalled()
  })

  it('prevents staff from modifying business settings', async () => {
    Membership.findOne.mockResolvedValue({
      _id: MEMBERSHIP_ID,
      role: 'STAFF',
      isActive: true,
    })

    await request(createTestApp())
      .patch(`${BASE}/${BUSINESS_ID}`)
      .set('Origin', ORIGIN)
      .set('X-Test-User', 'authenticated')
      .send({
        settings: {
          bookingWindowDays: 60,
        },
      })
      .expect(403)

    expect(updateBusiness)
      .not.toHaveBeenCalled()
  })

  it('allows admin to add staff membership', async () => {
    await request(createTestApp())
      .post(`${BASE}/${BUSINESS_ID}/memberships`)
      .set('Origin', ORIGIN)
      .set('X-Test-User', 'authenticated')
      .send({
        email: 'staff@example.com',
      })
      .expect(201)

    expect(addStaffMembership)
      .toHaveBeenCalled()
  })

  it('rejects attempts to grant admin role', async () => {
    await request(createTestApp())
      .post(`${BASE}/${BUSINESS_ID}/memberships`)
      .set('Origin', ORIGIN)
      .set('X-Test-User', 'authenticated')
      .send({
        email: 'staff@example.com',
        role: 'BUSINESS_ADMIN',
      })
      .expect(422)

    expect(addStaffMembership)
      .not.toHaveBeenCalled()
  })

  it('rejects invalid business identifiers', async () => {
    await request(createTestApp())
      .patch(`${BASE}/invalid-id`)
      .set('Origin', ORIGIN)
      .set('X-Test-User', 'authenticated')
      .send({
        name: 'Updated Salon',
      })
      .expect(422)
  })
})
