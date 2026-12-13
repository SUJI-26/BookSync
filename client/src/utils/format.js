export function formatPrice(minor) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
  }).format(minor / 100)
}

export function formatDateTime(value) {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value))
}

export function formatTime(value) {
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value))
}

export function todayIST() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).formatToParts(new Date())

  const value = type =>
    parts.find(part => part.type === type)?.value

  return `${value('year')}-${value('month')}-${value('day')}`
}

export function addDays(date, count) {
  const value = new Date(`${date}T00:00:00Z`)

  value.setUTCDate(value.getUTCDate() + count)

  return value.toISOString().slice(0, 10)
}

export function toUTC(date, time) {
  return new Date(
    `${date}T${time}:00+05:30`
  ).toISOString()
}

export function getId(item) {
  return String(item?.id ?? item?._id ?? '')
}

export function countdown(expiresAt, now = Date.now()) {
  const seconds = Math.max(
    0,
    Math.ceil(
      (new Date(expiresAt).getTime() - now) / 1000
    )
  )

  const minutes = Math.floor(seconds / 60)

  return `${String(minutes).padStart(2, '0')}:${String(
    seconds % 60
  ).padStart(2, '0')}`
}