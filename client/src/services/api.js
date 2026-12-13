
const BASE_URL = '/api/v1'

export const SESSION_REFRESHED_EVENT =
  'booksync:session-refreshed'

export class ApiError extends Error {
  constructor(message, status, code, details) {
    super(message)

    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

async function request(path, options = {}) {
  const {
    method = 'GET',
    body,
    headers = {},
    signal,
  } = options

  const response = await fetch(
    `${BASE_URL}${path}`,
    {
      method,
      credentials: 'include',

      headers: {
        ...(body !== undefined
          ? { 'Content-Type': 'application/json' }
          : {}),

        ...headers,
      },

      body: body !== undefined
        ? JSON.stringify(body)
        : undefined,

      signal,
    }
  )

  const payload = await response.json()
    .catch(() => null)

  if (!response.ok) {
    throw new ApiError(
      payload?.error?.message ||
      payload?.message ||
      `Request failed (${response.status})`,

      response.status,
      payload?.error?.code,
      payload?.error?.details
    )
  }

  return payload
}

// Single refresh request per browser tab.

let refreshPromise = null

export function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = request('/auth/refresh', {
      method: 'POST',
    })
      .then(result => {
        window.dispatchEvent(
          new Event(SESSION_REFRESHED_EVENT)
        )

        return result
      })
      .finally(() => {
        refreshPromise = null
      })
  }

  return refreshPromise
}

export async function api(path, options = {}) {
  const {
    refresh = true,
    ...requestOptions
  } = options

  try {
    return await request(path, requestOptions)

  } catch (error) {
    if (
      error.status !== 401 ||
      !refresh ||
      requestOptions.signal?.aborted
    ) {
      throw error
    }

    await refreshSession()

    return request(path, requestOptions)
  }
}

export function createIdempotencyKey() {
  return crypto.randomUUID()
}

export function getItems(payload) {
  const data = payload?.data

  if (Array.isArray(data)) return data
  if (Array.isArray(data?.items)) return data.items
  if (Array.isArray(data?.data)) return data.data

  return []
}
