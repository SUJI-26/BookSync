
export const SLOT_MINUTES = 15

export const SLOT_MS = SLOT_MINUTES * 60 * 1000

const IST_OFFSET_MS = 330 * 60 * 1000

export function localDateKey(value = new Date()) {
  return new Date(
    new Date(value).getTime() + IST_OFFSET_MS
  ).toISOString().slice(0, 10)
}

export function isValidDateKey(value) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false
  }

  const date = new Date(`${value}T00:00:00Z`)

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  )
}

export function addDays(dateKey, days) {
  const date = new Date(`${dateKey}T00:00:00Z`)

  date.setUTCDate(date.getUTCDate() + days)

  return date.toISOString().slice(0, 10)
}

export function getDayOfWeek(dateKey) {
  return new Date(
    `${dateKey}T00:00:00Z`
  ).getUTCDay()
}

export function timeToMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number)

  return hours * 60 + minutes
}

export function localDateTime(dateKey, minutes = 0) {
  const midnight = new Date(
    `${dateKey}T00:00:00+05:30`
  ).getTime()

  return new Date(midnight + minutes * 60000)
}

export function intervalsOverlap(
  startA,
  endA,
  startB,
  endB
) {
  return (
    new Date(startA).getTime() <
      new Date(endB).getTime() &&
    new Date(endA).getTime() >
      new Date(startB).getTime()
  )
}

export function getTimeBlocks(startAt, endAt) {
  const start = new Date(startAt).getTime()
  const end = new Date(endAt).getTime()

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start >= end ||
    start % SLOT_MS !== 0 ||
    end % SLOT_MS !== 0 ||
    end - start > 180 * 60000
  ) {
    throw new RangeError('Invalid reservation interval')
  }

  const blocks = []

  for (
    let current = start;
    current < end;
    current += SLOT_MS
  ) {
    blocks.push(new Date(current))
  }

  return blocks
}

export function isWithinBookingWindow(
  dateKey,
  settings,
  now = new Date()
) {
  const today = localDateKey(now)

  const lastDate = addDays(
    today,
    settings.bookingWindowDays
  )

  return dateKey >= today && dateKey <= lastDate
}

export function generateAvailableSlots({
  date,
  business,
  staff,
  service,
  exceptions = [],
  reservations = [],
  now = new Date(),
}) {
  if (!isWithinBookingWindow(
    date,
    business.settings,
    now
  )) {
    return []
  }

  const day = getDayOfWeek(date)

  const businessHours = business.operatingHours.find(
    item => item.day === day
  )

  const staffHours = staff.workingHours.find(
    item => item.day === day
  )

  if (!businessHours?.isOpen || !staffHours?.isOpen) {
    return []
  }

  const opening = Math.max(
    timeToMinutes(businessHours.open),
    timeToMinutes(staffHours.open)
  )

  const closing = Math.min(
    timeToMinutes(businessHours.close),
    timeToMinutes(staffHours.close)
  )

  const duration = service.durationMinutes

  const earliestStart =
    now.getTime() +
    business.settings.minBookingNoticeMinutes * 60000

  const breaks = (staff.breakTimes || [])
    .filter(item => item.day === day)
    .map(item => ({
      startAt: localDateTime(
        date,
        timeToMinutes(item.start)
      ),
      endAt: localDateTime(
        date,
        timeToMinutes(item.end)
      ),
    }))

  const unavailablePeriods = [
    ...breaks,
    ...exceptions,
  ]

  const occupied = new Set(
    reservations.map(item =>
      new Date(item.blockStart).getTime()
    )
  )

  const available = []

  for (
    let minute = opening;
    minute + duration <= closing;
    minute += SLOT_MINUTES
  ) {
    const startAt = localDateTime(date, minute)

    const endAt = localDateTime(
      date,
      minute + duration
    )

    if (startAt.getTime() < earliestStart) {
      continue
    }

    const overlapsUnavailable =
      unavailablePeriods.some(period =>
        intervalsOverlap(
          startAt,
          endAt,
          period.startAt,
          period.endAt
        )
      )

    if (overlapsUnavailable) continue

    const blocks = getTimeBlocks(startAt, endAt)

    const hasOccupiedBlock = blocks.some(
      block => occupied.has(block.getTime())
    )

    if (hasOccupiedBlock) continue

    available.push({
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
    })
  }

  return available
}
