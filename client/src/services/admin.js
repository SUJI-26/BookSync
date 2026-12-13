
import { api, getItems } from './api.js'

function unwrap(payload, name) {
  return payload?.data?.[name] ?? payload?.data
}

function items(payload, name) {
  const nested = payload?.data?.[name]

  return Array.isArray(nested)
    ? nested
    : getItems(payload)
}

const base = id => `/businesses/${id}`

export async function getMyBusinesses() {
  return items(
    await api('/businesses/mine'),
    'businesses'
  )
}

export async function createBusiness(input) {
  return unwrap(
    await api('/businesses', {
      method: 'POST',
      body: input,
    }),
    'business'
  )
}

export async function updateBusiness(id, input) {
  return unwrap(
    await api(base(id), {
      method: 'PATCH',
      body: input,
    }),
    'business'
  )
}

export async function getAnalytics(id, from, to) {
  const query = new URLSearchParams({ from, to })

  return unwrap(
    await api(`${base(id)}/analytics?${query}`),
    'analytics'
  )
}

// SERVICES

export async function getManagedServices(id) {
  return items(
    await api(`${base(id)}/services/manage`),
    'services'
  )
}

export async function createService(id, input) {
  return api(`${base(id)}/services`, {
    method: 'POST',
    body: input,
  })
}

export async function updateService(id, serviceId, input) {
  return api(`${base(id)}/services/${serviceId}`, {
    method: 'PATCH',
    body: input,
  })
}

export async function deactivateService(id, serviceId) {
  return api(`${base(id)}/services/${serviceId}`, {
    method: 'DELETE',
  })
}

// MEMBERSHIPS

export async function getMemberships(id) {
  return items(
    await api(`${base(id)}/memberships`),
    'memberships'
  )
}

export async function addMembership(id, email) {
  return api(`${base(id)}/memberships`, {
    method: 'POST',
    body: { email },
  })
}

// STAFF

export async function getManagedStaff(id) {
  return items(
    await api(`${base(id)}/staff/manage`),
    'staff'
  )
}

export async function createStaff(id, input) {
  return api(`${base(id)}/staff`, {
    method: 'POST',
    body: input,
  })
}

export async function updateStaff(id, staffId, input) {
  return api(`${base(id)}/staff/${staffId}`, {
    method: 'PATCH',
    body: input,
  })
}

export async function deactivateStaff(id, staffId) {
  return api(`${base(id)}/staff/${staffId}`, {
    method: 'DELETE',
  })
}

export async function updateStaffAvailability(
  id,
  staffId,
  input
) {
  return api(`${base(id)}/staff/${staffId}/availability`, {
    method: 'PUT',
    body: input,
  })
}

// APPOINTMENTS

export async function getBusinessAppointments(
  id,
  page = 1,
  status = ''
) {
  const query = new URLSearchParams({
    page: String(page),
    limit: '20',
  })

  if (status) query.set('status', status)

  return api(`${base(id)}/appointments?${query}`)
}

export async function finalizeAppointment(
  id,
  appointmentId,
  status,
  key
) {
  return api(
    `${base(id)}/appointments/${appointmentId}/status`,
    {
      method: 'PATCH',
      body: { status },
      headers: {
        'Idempotency-Key': key,
      },
    }
  )
}

// WAITLIST AND AUDIT HISTORY

export async function getBusinessWaitlist(id) {
  return items(
    await api(`${base(id)}/waitlist/manage`),
    'entries'
  )
}

export async function getActivityLogs(id, page = 1) {
  return api(
    `${base(id)}/activity?page=${page}&limit=20`
  )
}
