
import { describe, it, expect } from 'vitest'

import {
  defaultOperatingHours,
  DEFAULT_SETTINGS,
} from '../constants/business.js'

import {
  localDateKey,
  localDateTime,
  isValidDateKey,
  intervalsOverlap,
  getTimeBlocks,
  generateAvailableSlots,
} from '../utils/scheduling.js'

const date = '2030-01-07'
const now = new Date('2030-01-06T00:00:00Z')

function fixture() {
  return {
    date,
    business: {
      operatingHours: defaultOperatingHours(),
      settings: { ...DEFAULT_SETTINGS },
    },
    staff: {
      workingHours: defaultOperatingHours(),
      breakTimes: [],
    },
    service: {
      durationMinutes: 30,
    },
    exceptions: [],
    reservations: [],
    now,
  }
}

function containsTime(slots, hour, minute = 0) {
  const expected = localDateTime(
    date,
    hour * 60 + minute
  ).toISOString()

  return slots.some(
    slot => slot.startAt === expected
  )
}

describe('BookSync scheduling engine', () => {
  it('converts IST to UTC correctly', () => {
    expect(
      localDateTime(date, 600).toISOString()
    ).toBe('2030-01-07T04:30:00.000Z')

    expect(
      localDateKey('2030-01-06T20:00:00Z')
    ).toBe('2030-01-07')
  })

  it('rejects invalid calendar dates', () => {
    expect(isValidDateKey('2030-02-30')).toBe(false)
    expect(isValidDateKey('2030-01-07')).toBe(true)
  })

  it('allows adjacent appointments', () => {
    expect(
      intervalsOverlap(
        localDateTime(date, 600),
        localDateTime(date, 630),
        localDateTime(date, 630),
        localDateTime(date, 660)
      )
    ).toBe(false)
  })

  it('detects overlapping intervals', () => {
    expect(
      intervalsOverlap(
        localDateTime(date, 600),
        localDateTime(date, 660),
        localDateTime(date, 630),
        localDateTime(date, 675)
      )
    ).toBe(true)
  })

  it('creates four blocks for a 60-minute service', () => {
    const blocks = getTimeBlocks(
      localDateTime(date, 600),
      localDateTime(date, 660)
    )

    expect(blocks).toHaveLength(4)

    expect(blocks[3].toISOString())
      .toBe(localDateTime(date, 645).toISOString())
  })

  it('rejects non-aligned reservation blocks', () => {
    expect(() =>
      getTimeBlocks(
        localDateTime(date, 605),
        localDateTime(date, 635)
      )
    ).toThrow(RangeError)
  })

  it('generates valid continuous appointment slots', () => {
    const slots = generateAvailableSlots(fixture())

    expect(slots).toHaveLength(31)
    expect(containsTime(slots, 9)).toBe(true)
    expect(containsTime(slots, 16, 30)).toBe(true)
    expect(containsTime(slots, 16, 45)).toBe(false)
  })

  it('returns no slots on a closed day', () => {
    const input = fixture()

    input.date = '2030-01-13'

    expect(generateAvailableSlots(input))
      .toEqual([])
  })

  it('intersects business and staff working hours', () => {
    const input = fixture()

    input.staff.workingHours[1].open = '10:00'
    input.staff.workingHours[1].close = '15:00'

    const slots = generateAvailableSlots(input)

    expect(containsTime(slots, 9)).toBe(false)
    expect(containsTime(slots, 10)).toBe(true)
    expect(containsTime(slots, 15)).toBe(false)
  })

  it('excludes breaks and leave periods', () => {
    const input = fixture()

    input.staff.breakTimes = [{
      day: 1,
      start: '13:00',
      end: '14:00',
    }]

    input.exceptions = [{
      startAt: localDateTime(date, 600),
      endAt: localDateTime(date, 660),
    }]

    const slots = generateAvailableSlots(input)

    expect(containsTime(slots, 12, 45)).toBe(false)
    expect(containsTime(slots, 10)).toBe(false)
    expect(containsTime(slots, 14)).toBe(true)
  })

  it('excludes existing bookings and holds', () => {
    const input = fixture()

    input.reservations = [
      {
        blockStart: localDateTime(date, 600),
        reservationType: 'BOOKING',
      },
      {
        blockStart: localDateTime(date, 615),
        reservationType: 'HOLD',
      },
    ]

    const slots = generateAvailableSlots(input)

    expect(containsTime(slots, 9, 45)).toBe(false)
    expect(containsTime(slots, 10)).toBe(false)
    expect(containsTime(slots, 10, 30)).toBe(true)
  })

  it('respects minimum booking notice', () => {
    const input = fixture()

    input.now = localDateTime(date, 555)

    const slots = generateAvailableSlots(input)

    expect(containsTime(slots, 9, 30)).toBe(false)
    expect(containsTime(slots, 9, 45)).toBe(true)
  })

  it('rejects dates outside the booking window', () => {
    const input = fixture()

    input.date = '2030-02-20'

    expect(generateAvailableSlots(input))
      .toEqual([])
  })
})
