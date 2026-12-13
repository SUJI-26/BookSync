import {
  addDays,
  localDateTime,
  isValidDateKey,
} from './scheduling.js'

export function isValidAnalyticsRange(from, to) {
  if (
    !isValidDateKey(from) ||
    !isValidDateKey(to)
  ) {
    return false
  }

  return (
    from <= to &&
    to <= addDays(from, 89)
  )
}

export function analyticsDateRange(from, to) {
  if (!isValidAnalyticsRange(from, to)) {
    throw new RangeError(
      'Invalid analytics date range'
    )
  }

  return {
    startAt: localDateTime(from),
    endAt: localDateTime(addDays(to, 1)),
  }
}

export function percentage(numerator, denominator) {
  if (!denominator) return 0

  return Math.round(
    (numerator / denominator) * 10000
  ) / 100
}

export function summarizeAppointments(rows) {
  const result = {
    total: 0,
    confirmed: 0,
    completed: 0,
    cancelled: 0,
    rescheduled: 0,
    noShow: 0,

    completedValueMinor: 0,
    confirmedValueMinor: 0,
  }

  const fields = {
    CONFIRMED: 'confirmed',
    COMPLETED: 'completed',
    CANCELLED: 'cancelled',
    RESCHEDULED: 'rescheduled',
    NO_SHOW: 'noShow',
  }

  for (const row of rows) {
    const field = fields[row._id]

    if (!field) continue

    result[field] += row.count
    result.total += row.count

    if (row._id === 'COMPLETED') {
      result.completedValueMinor += row.valueMinor
    }

    if (row._id === 'CONFIRMED') {
      result.confirmedValueMinor += row.valueMinor
    }
  }

  return {
    ...result,

    completionRate: percentage(
      result.completed,
      result.completed + result.noShow
    ),
  }
}