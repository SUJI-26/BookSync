
import { ApiResponse } from '../utils/ApiResponse.js'
import * as catalog from '../services/catalog.service.js'

export async function createService(req, res) {
  const result = await catalog.createService(
    req.tenant,
    req.validated.body
  )

  return ApiResponse.created(res, result)
}

export async function listServices(req, res) {
  const result = await catalog.listServices(
    req.validated.params.businessId
  )

  return ApiResponse.success(res, result)
}

export async function manageServices(req, res) {
  const result = await catalog.listServices(
    req.tenant.businessId,
    true
  )

  return ApiResponse.success(res, result)
}

export async function updateService(req, res) {
  const result = await catalog.updateService(
    req.tenant,
    req.validated.params.id,
    req.validated.body
  )

  return ApiResponse.success(res, result)
}

export async function deactivateService(req, res) {
  const result = await catalog.deactivateService(
    req.tenant,
    req.validated.params.id
  )

  return ApiResponse.success(res, result)
}

export async function createStaff(req, res) {
  const result = await catalog.createStaff(
    req.tenant,
    req.validated.body
  )

  return ApiResponse.created(res, result)
}

export async function listStaff(req, res) {
  const result = await catalog.listStaff(
    req.validated.params.businessId,
    req.validated.query
  )

  return ApiResponse.success(res, result)
}

export async function manageStaff(req, res) {
  const result = await catalog.listStaff(
    req.tenant.businessId,
    {},
    true
  )

  return ApiResponse.success(res, result)
}

export async function ownStaffProfile(req, res) {
  const result = await catalog.getOwnStaffProfile(
    req.tenant
  )

  return ApiResponse.success(res, result)
}

export async function updateStaff(req, res) {
  const result = await catalog.updateStaff(
    req.tenant,
    req.validated.params.id,
    req.validated.body
  )

  return ApiResponse.success(res, result)
}

export async function deactivateStaff(req, res) {
  const result = await catalog.deactivateStaff(
    req.tenant,
    req.validated.params.id
  )

  return ApiResponse.success(res, result)
}

export async function updateAvailability(req, res) {
  const result = await catalog.updateAvailability(
    req.tenant,
    req.validated.params.id,
    req.validated.body
  )

  return ApiResponse.success(res, result)
}

export async function createBlock(req, res) {
  const result = await catalog.createBlock(
    req.tenant,
    req.validated.params.id,
    req.validated.body
  )

  return ApiResponse.created(res, result)
}

export async function listBlocks(req, res) {
  const result = await catalog.listBlocks(
    req.tenant,
    req.validated.params.id
  )

  return ApiResponse.success(res, result)
}

export async function deleteBlock(req, res) {
  const result = await catalog.deleteBlock(
    req.tenant,
    req.validated.params.id,
    req.validated.params.blockId
  )

  return ApiResponse.success(res, result)
}
