import { api } from './api.js'

export async function getCurrentUser() {
  const response = await api('/auth/me')

  const user =
    response?.data?.user ||
    response?.data

  if (!user || !(user.id || user._id)) {
    throw new Error(
      'Unexpected authentication response'
    )
  }

  return {
    ...user,
    id: String(user.id || user._id),
  }
}

export async function login(input) {
  await api('/auth/login', {
    method: 'POST',
    body: input,
    refresh: false,
  })

  return getCurrentUser()
}

export async function register(input) {
  return api('/auth/register', {
    method: 'POST',
    body: input,
    refresh: false,
  })
}

export async function logout() {
  return api('/auth/logout', {
    method: 'POST',
  })
}