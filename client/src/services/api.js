
const API_BASE_URL = '/api/v1'

export async function apiRequest(endpoint, options = {}) {
  const response = await fetch(
    `${API_BASE_URL}${endpoint}`,
    {
      ...options,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    }
  )

  const data = await response.json().catch(() => null)

  if (!response.ok || data?.success === false) {
    throw new Error(
      data?.error?.message ||
      `Request failed (${response.status})`
    )
  }

  if (!data) {
    throw new Error('Invalid API response')
  }

  return data
}
