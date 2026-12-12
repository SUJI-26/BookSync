import { apiRequest } from './api'

export async function getSystemStatus() {
  const response = await apiRequest('/ready')
  return response.data
}