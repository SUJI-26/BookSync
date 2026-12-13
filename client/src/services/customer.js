import { api, getItems } from './api.js'

function items(payload, name) {
  if (Array.isArray(payload?.data?.[name])) {
    return payload.data[name]
  }

  return getItems(payload)
}

export async function listBusinesses(page = 1) {
  const response = await api(
    `/businesses?page=${page}&limit=12`
  )

  const businesses = items(response, 'businesses')

  return {
    items: businesses,
    total:
      response.pagination?.total ??
      response.data?.pagination?.total ??
      response.data?.total ??
      null,
  }
}

export async function getBusiness(id) {
  const response = await api(`/businesses/${id}`)

  return response.data?.business ?? response.data
}

export async function listServices(businessId) {
  const response = await api(
    `/businesses/${businessId}/services`
  )

  return items(response, 'services')
}

export async function listStaff(businessId, serviceId) {
  const query = new URLSearchParams({ serviceId })

  const response = await api(
    `/businesses/${businessId}/staff?${query}`
  )

  return items(response, 'staff')
}

export async function getAvailability(
  businessId,
  input
) {
  const query = new URLSearchParams(input)

  const response = await api(
    `/businesses/${businessId}/availability?${query}`
  )

  return response.data
}

export async function createBooking(
  businessId,
  input,
  key
) {
  const response = await api(
    `/businesses/${businessId}/appointments`,
    {
      method: 'POST',
      body: input,
      headers: {
        'Idempotency-Key': key,
      },
    }
  )

  return response.data
}

export async function getMyAppointments(
  page = 1,
  status = ''
) {
  const query = new URLSearchParams({
    page: String(page),
    limit: '10',
  })

  if (status) {
    query.set('status', status)
  }

  return api(`/me/appointments?${query}`)
}

export async function getAppointment(
  businessId,
  appointmentId
) {
  const response = await api(
    `/businesses/${businessId}/appointments/${appointmentId}`
  )

  return response.data?.appointment ?? response.data
}

export async function cancelBooking(
  businessId,
  appointmentId,
  reason,
  key
) {
  const response = await api(
    `/businesses/${businessId}/appointments/${appointmentId}/cancel`,
    {
      method: 'POST',
      body: { reason },
      headers: {
        'Idempotency-Key': key,
      },
    }
  )

  return response.data
}

export async function rescheduleBooking(
  businessId,
  appointmentId,
  input,
  key
) {
  const response = await api(
    `/businesses/${businessId}/appointments/${appointmentId}/reschedule`,
    {
      method: 'POST',
      body: input,
      headers: {
        'Idempotency-Key': key,
      },
    }
  )

  return response.data
}

export async function joinWaitlist(
  businessId,
  input
) {
  const response = await api(
    `/businesses/${businessId}/waitlist`,
    {
      method: 'POST',
      body: input,
    }
  )

  return response.data
}

export async function getMyWaitlist() {
  return items(
    await api('/me/waitlist'),
    'entries'
  )
}

export async function getMyOffers() {
  return items(
    await api('/me/offers'),
    'offers'
  )
}

export async function withdrawWaitlist(
  businessId,
  entryId
) {
  return api(
    `/businesses/${businessId}/waitlist/${entryId}/withdraw`,
    {
      method: 'POST',
    }
  )
}

export async function respondToOffer(
  businessId,
  offerId,
  action
) {
  if (!['accept', 'decline'].includes(action)) {
    throw new Error('Invalid offer action')
  }

  return api(
    `/businesses/${businessId}/offers/${offerId}/${action}`,
    {
      method: 'POST',
    }
  )
}