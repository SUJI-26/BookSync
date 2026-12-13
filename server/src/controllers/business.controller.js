
import { ApiResponse } from '../utils/ApiResponse.js'

import {
  createBusiness,
  listBusinesses,
  getBusiness,
  getMyBusinesses,
  updateBusiness,
  addStaffMembership,
  listMembers,
} from '../services/business.service.js'

export async function create(req, res) {
  const result = await createBusiness(
    req.auth.userId,
    req.validated.body
  )

  return ApiResponse.created(res, result)
}

export async function list(req, res) {
  const result = await listBusinesses(
    req.validated.query
  )

  return ApiResponse.paginated(
    res,
    result.data,
    result.pagination
  )
}

export async function details(req, res) {
  const business = await getBusiness(
    req.validated.params.businessId
  )

  return ApiResponse.success(res, business)
}

export async function mine(req, res) {
  const businesses = await getMyBusinesses(
    req.auth.userId
  )

  return ApiResponse.success(res, businesses)
}

export async function update(req, res) {
  const business = await updateBusiness(
    req.tenant,
    req.validated.body
  )

  return ApiResponse.success(res, business)
}

export async function addMember(req, res) {
  const member = await addStaffMembership(
    req.tenant,
    req.validated.body
  )

  return ApiResponse.created(res, member)
}

export async function members(req, res) {
  const result = await listMembers(
    req.tenant.businessId
  )

  return ApiResponse.success(res, result)
}
