export const BUSINESS_ROLES = Object.freeze({
  ADMIN: 'BUSINESS_ADMIN',
  STAFF: 'STAFF',
})

export const BUSINESS_CATEGORIES = [
  'SALON',
  'CLINIC',
  'CONSULTING',
  'SERVICE_CENTER',
  'OTHER',
]

export const DEFAULT_SETTINGS = Object.freeze({
  slotIntervalMinutes: 15,
  bookingWindowDays: 30,
  minBookingNoticeMinutes: 30,
  cancellationNoticeMinutes: 120,
  offerValidityMinutes: 15,
  waitlistMinNoticeMinutes: 30,
})

export function defaultOperatingHours() {
  return Array.from({ length: 7 }, (_, day) => ({
    day,
    isOpen: day !== 0,
    open: '09:00',
    close: '17:00',
  }))
}