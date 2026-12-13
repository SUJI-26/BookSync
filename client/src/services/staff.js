import { api, getItems } from './api.js'

export async function getOwnStaffProfile(businessId) {
  const response = await api(
    `/businesses/${businessId}/staff/mine`
  )

  return (
    response.data?.staff ??
    response.data?.profile ??
    response.data
  )
}

export async function saveAvailability(
  businessId,
  staffId,
  input
) {
  return api(
    `/businesses/${businessId}/staff/${staffId}/availability`,
    {
      method: 'PUT',
      body: input,
    }
  )
}

export async function getAvailabilityBlocks(
  businessId,
  staffId
) {
  const response = await api(
    `/businesses/${businessId}/staff/${staffId}/blocks`
  )

  return Array.isArray(response.data?.blocks)
    ? response.data.blocks
    : getItems(response)
}

export async function createAvailabilityBlock(
  businessId,
  staffId,
  input
) {
  return api(
    `/businesses/${businessId}/staff/${staffId}/blocks`,
    {
      method: 'POST',
      body: input,
    }
  )
}

export async function deleteAvailabilityBlock(
  businessId,
  staffId,
  blockId
) {
  return api(
    `/businesses/${businessId}/staff/${staffId}/blocks/${blockId}`,
    {
      method: 'DELETE',
    }
  )
}