export function calculateOfferExpiry(
  startAt,
  settings,
  now = new Date()
) {
  const noticeMinutes = Math.max(
    settings.minBookingNoticeMinutes,
    settings.waitlistMinNoticeMinutes
  )

  const normalExpiry =
    now.getTime() +
    settings.offerValidityMinutes * 60000

  const latestExpiry =
    new Date(startAt).getTime() -
    noticeMinutes * 60000

  const expiry = Math.min(
    normalExpiry,
    latestExpiry
  )

  // Require at least one minute to respond.
  if (expiry - now.getTime() < 60000) {
    return null
  }

  return new Date(expiry)
}

export function isOfferExpired(
  offer,
  now = new Date()
) {
  return (
    new Date(offer.expiresAt).getTime() <=
    now.getTime()
  )
}

export function matchesWaitlistEntry(entry, slot) {
  const start = new Date(slot.startAt).getTime()

  return (
    entry.status === 'WAITING' &&
    entry.active === true &&

    String(entry.businessId) ===
      String(slot.businessId) &&

    String(entry.serviceId) ===
      String(slot.serviceId) &&

    (
      !entry.staffId ||
      String(entry.staffId) === String(slot.staffId)
    ) &&

    start >= new Date(entry.earliestStartAt).getTime() &&

    start <= new Date(entry.latestStartAt).getTime()
  )
}