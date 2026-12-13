
import { describe, it, expect } from 'vitest'

import {
  EVENTS,
  EVENT_MESSAGES,
} from '../utils/eventTypes.js'

import {
  isValidAnalyticsRange,
  analyticsDateRange,
  percentage,
  summarizeAppointments,
} from '../utils/analytics.js'

import {
  notificationQuerySchema,
  notificationParamsSchema,
  activityQuerySchema,
  analyticsQuerySchema,
} from '../validators/dashboard.validator.js'

describe('Analytics utilities', () => {
  it('accepts a valid analytics date range', () => {
    expect(
      isValidAnalyticsRange(
        '2030-01-01',
        '2030-01-31'
      )
    ).toBe(true)
  })

  it('rejects invalid calendar dates', () => {
    expect(
      isValidAnalyticsRange(
        '2030-02-30',
        '2030-03-10'
      )
    ).toBe(false)
  })

  it('rejects date ranges longer than 90 days', () => {
    expect(
      isValidAnalyticsRange(
        '2030-01-01',
        '2030-12-31'
      )
    ).toBe(false)
  })

  it('converts local date boundaries to UTC', () => {
    const result = analyticsDateRange(
      '2030-01-01',
      '2030-01-01'
    )

    expect(result.startAt.toISOString())
      .toBe('2029-12-31T18:30:00.000Z')

    expect(result.endAt.toISOString())
      .toBe('2030-01-01T18:30:00.000Z')
  })

  it('handles division by zero', () => {
    expect(percentage(0, 0)).toBe(0)
    expect(percentage(3, 4)).toBe(75)
  })

  it('calculates appointment totals correctly', () => {
    const result = summarizeAppointments([
      {
        _id: 'CONFIRMED',
        count: 5,
        valueMinor: 250000,
      },

      {
        _id: 'COMPLETED',
        count: 8,
        valueMinor: 400000,
      },

      {
        _id: 'CANCELLED',
        count: 3,
        valueMinor: 150000,
      },

      {
        _id: 'NO_SHOW',
        count: 2,
        valueMinor: 100000,
      },
    ])

    expect(result.total).toBe(18)
    expect(result.completed).toBe(8)
    expect(result.completionRate).toBe(80)

    expect(result.completedValueMinor)
      .toBe(400000)

    expect(result.confirmedValueMinor)
      .toBe(250000)
  })
})

describe('Notification event configuration', () => {
  it('defines a message for every event type', () => {
    for (const action of Object.values(EVENTS)) {
      expect(EVENT_MESSAGES[action]?.title)
        .toBeTruthy()

      expect(EVENT_MESSAGES[action]?.message)
        .toBeTruthy()
    }
  })
})

describe('Dashboard validation', () => {
  it('converts unread query to boolean', () => {
    expect(
      notificationQuerySchema.parse({
        unread: 'true',
      }).unread
    ).toBe(true)

    expect(
      notificationQuerySchema.parse({
        unread: 'false',
      }).unread
    ).toBe(false)
  })

  it('rejects excessive pagination limits', () => {
    expect(
      notificationQuerySchema.safeParse({
        limit: '500',
      }).success
    ).toBe(false)
  })

  it('rejects invalid notification identifiers', () => {
    expect(
      notificationParamsSchema.safeParse({
        id: 'invalid-id',
      }).success
    ).toBe(false)
  })

  it('rejects unknown activity actions', () => {
    expect(
      activityQuerySchema.safeParse({
        action: 'UNKNOWN_ACTION',
      }).success
    ).toBe(false)
  })

  it('rejects reversed analytics dates', () => {
    expect(
      analyticsQuerySchema.safeParse({
        from: '2030-01-31',
        to: '2030-01-01',
      }).success
    ).toBe(false)
  })
})
