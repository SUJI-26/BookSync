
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
    if (req.get('X-Test-User') !== 'authenticated') {
      return res.status(401).json({
        success: false,
      })
    }

    req.auth = {
      userId: '507f1f77bcf86cd799439011',
    }

    next()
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

vi.mock('../services/catalog.service.js', () => ({
  createService: vi.fn(),
  listServices: vi.fn(),
  updateService: vi.fn(),
  deactivateService: vi.fn(),
  createStaff: vi.fn(),
  listStaff: vi.fn(),
  getOwnStaffProfile: vi.fn(),
  updateStaff: vi.fn(),
  deactivateStaff: vi.fn(),
  updateAvailability: vi.fn(),
  createBlock: vi.fn(),
  listBlocks: vi.fn(),
  deleteBlock: vi.fn(),
}))

import { createCatalogRouter } from '../routes/catalog.routes.js'

import {
  notFound,
  errorHandler,
} from '../middleware/errorHandler.js'

import { requestId } from '../middleware/requestId.js'

import { Business } from '../models/Business.js'
import { Membership } from '../models/Membership.js'

import * as catalog from '../services/catalog.service.js'

import {
  createServiceSchema,
  createStaffSchema,
  availabilitySchema,
  createBlockSchema,
} from '../validators/catalog.validator.js'

import {
  defaultOperatingHours,
} from '../constants/business.js'

const BUSINESS_ID = '507f1f77bcf86cd799439012'
const USER_ID = '507f1f77bcf86cd799439011'
const RESOURCE_ID = '507f1f77bcf86cd799439013'

const ORIGIN = 'http://localhost:5173'

const BASE = `/api/v1/businesses/${BUSINESS_ID}`

const serviceInput = {
  name: 'Haircut',
  durationMinutes: 30,
  priceMinor: 50000,
}

function testApp() {
  const app = express()

  app.use(requestId)
  app.use(express.json())

  app.use('/api/v1/businesses', createCatalogRouter())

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
    _id: RESOURCE_ID,
    businessId: BUSINESS_ID,
    userId: USER_ID,
    role: 'BUSINESS_ADMIN',
  })

  catalog.createService.mockResolvedValue({
    id: RESOURCE_ID,
    ...serviceInput,
  })

  catalog.listServices.mockResolvedValue([
    serviceInput,
  ])
})

describe('Catalog input validation', () => {
  it('accepts a valid service', () => {
    expect(
      createServiceSchema.safeParse(serviceInput).success
    ).toBe(true)
  })

  it('rejects non-aligned service duration', () => {
    expect(
      createServiceSchema.safeParse({
        ...serviceInput,
        durationMinutes: 35,
      }).success
    ).toBe(false)
  })

  it('rejects negative prices', () => {
    expect(
      createServiceSchema.safeParse({
        ...serviceInput,
        priceMinor: -1,
      }).success
    ).toBe(false)
  })

  it('rejects duplicate service assignments', () => {
    expect(
      createStaffSchema.safeParse({
        userId: USER_ID,
        designation: 'Stylist',
        serviceIds: [RESOURCE_ID, RESOURCE_ID],
      }).success
    ).toBe(false)
  })

  it('accepts a valid weekly schedule', () => {
    expect(
      availabilitySchema.safeParse({
        workingHours: defaultOperatingHours(),
        breakTimes: [{
          day: 1,
          start: '13:00',
          end: '14:00',
        }],
      }).success
    ).toBe(true)
  })

  it('rejects overlapping breaks', () => {
    expect(
      availabilitySchema.safeParse({
        workingHours: defaultOperatingHours(),
        breakTimes: [
          {
            day: 1,
            start: '12:00',
            end: '13:00',
          },
          {
            day: 1,
            start: '12:30',
            end: '13:30',
          },
        ],
      }).success
    ).toBe(false)
  })

  it('rejects breaks outside working hours', () => {
    expect(
      availabilitySchema.safeParse({
        workingHours: defaultOperatingHours(),
        breakTimes: [{
          day: 1,
          start: '18:00',
          end: '19:00',
        }],
      }).success
    ).toBe(false)
  })

  it('rejects a reversed blocked interval', () => {
    expect(
      createBlockSchema.safeParse({
        startAt: '2030-01-02T10:00:00Z',
        endAt: '2030-01-02T09:00:00Z',
        type: 'LEAVE',
      }).success
    ).toBe(false)
  })
})

describe('Catalog API permissions', () => {
  it('allows public service discovery', async () => {
    const response = await request(testApp())
      .get(`${BASE}/services`)
      .expect(200)

    expect(response.body.data).toHaveLength(1)
  })

  it('allows an admin to create a service', async () => {
    const response = await request(testApp())
      .post(`${BASE}/services`)
      .set('Origin', ORIGIN)
      .set('X-Test-User', 'authenticated')
      .send(serviceInput)
      .expect(201)

    expect(response.body.data.name).toBe('Haircut')
  })

  it('prevents staff from creating services', async () => {
    Membership.findOne.mockResolvedValue({
      _id: RESOURCE_ID,
      role: 'STAFF',
    })

    await request(testApp())
      .post(`${BASE}/services`)
      .set('Origin', ORIGIN)
      .set('X-Test-User', 'authenticated')
      .send(serviceInput)
      .expect(403)

    expect(catalog.createService)
      .not.toHaveBeenCalled()
  })

  it('prevents cross-tenant service management', async () => {
    Membership.findOne.mockResolvedValue(null)

    await request(testApp())
      .patch(`${BASE}/services/${RESOURCE_ID}`)
      .set('Origin', ORIGIN)
      .set('X-Test-User', 'authenticated')
      .send({ name: 'Unauthorized update' })
      .expect(403)

    expect(catalog.updateService)
      .not.toHaveBeenCalled()
  })
})
