
import {
  describe,
  it,
  expect,
} from 'vitest'

import {
  calculateOfferExpiry,
  isOfferExpired,
  matchesWaitlistEntry,
} from '../utils/waitlistPolicy.js'

import {
  joinWaitlistSchema,
} from '../validators/waitlist.validator.js'

const BUSINESS_ID = '507f1f77bcf86cd799439011'
const SERVICE_ID = '507f1f77bcf86cd799439012'
const STAFF_ID = '507f1f77bcf86cd799439013'

const settings = {
  offerValidityMinutes: 15,
  minBookingNoticeMinutes: 30,
  waitlistMinNoticeMinutes: 30,
}

const now = new Date(
  '2030-01-07T09:00:00Z'
)

const slot = {
  businessId: BUSINESS_ID,
  serviceId: SERVICE_ID,
  staffId: STAFF_ID,

  startAt: new Date(
    '2030-01-07T11:00:00Z'
  ),
}

const entry = {
  businessId: BUSINESS_ID,
  serviceId: SERVICE_ID,
  staffId: null,

  status: 'WAITING',
  active: true,

  earliestStartAt: new Date(
    '2030-01-07T10:00:00Z'
  ),

  latestStartAt: new Date(
    '2030-01-07T12:00:00Z'
  ),
}

describe('Waitlist offer expiration', () => {
  it('creates a normal 15-minute offer', () => {
    expect(
      calculateOfferExpiry(
        slot.startAt,
        settings,
        now
      ).toISOString()
    ).toBe('2030-01-07T09:15:00.000Z')
  })

  it('shortens offers near the booking notice deadline', () => {
    const startAt = new Date(
      '2030-01-07T09:40:00Z'
    )

    expect(
      calculateOfferExpiry(
        startAt,
        settings,
        now
      ).toISOString()
    ).toBe('2030-01-07T09:10:00.000Z')
  })

  it('rejects offers with insufficient notice', () => {
    const startAt = new Date(
      '2030-01-07T09:30:00Z'
    )

    expect(
      calculateOfferExpiry(
        startAt,
        settings,
        now
      )
    ).toBeNull()
  })

  it('detects an expired offer at its deadline', () => {
    expect(
      isOfferExpired(
        { expiresAt: now },
        now
      )
    ).toBe(true)
  })
})

describe('Waitlist eligibility', () => {
  it('matches a customer without staff preference', () => {
    expect(
      matchesWaitlistEntry(entry, slot)
    ).toBe(true)
  })

  it('rejects a different staff preference', () => {
    expect(
      matchesWaitlistEntry({
        ...entry,
        staffId: BUSINESS_ID,
      }, slot)
    ).toBe(false)
  })

  it('rejects slots outside the requested time range', () => {
    expect(
      matchesWaitlistEntry(entry, {
        ...slot,

        startAt: new Date(
          '2030-01-07T13:00:00Z'
        ),
      })
    ).toBe(false)
  })

  it('rejects inactive waitlist entries', () => {
    expect(
      matchesWaitlistEntry({
        ...entry,
        status: 'WITHDRAWN',
        active: false,
      }, slot)
    ).toBe(false)
  })
})

describe('Waitlist request validation', () => {
  it('accepts a valid time range', () => {
    expect(
      joinWaitlistSchema.safeParse({
        serviceId: SERVICE_ID,
        staffId: STAFF_ID,

        earliestStartAt:
          '2030-01-07T10:00:00Z',

        latestStartAt:
          '2030-01-07T12:00:00Z',
      }).success
    ).toBe(true)
  })

  it('rejects time ranges across local dates', () => {
    expect(
      joinWaitlistSchema.safeParse({
        serviceId: SERVICE_ID,

        earliestStartAt:
          '2030-01-07T17:00:00Z',

        latestStartAt:
          '2030-01-07T20:00:00Z',
      }).success
    ).toBe(false)
  })
})
