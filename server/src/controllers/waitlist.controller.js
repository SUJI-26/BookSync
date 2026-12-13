import { ApiResponse } from '../utils/ApiResponse.js'

import * as waitlist from '../services/waitlist.service.js'

export async function join(req, res) {
  const result = await waitlist.joinWaitlist({
    businessId: req.validated.params.businessId,
    userId: req.auth.userId,
    input: req.validated.body,
  })

  return ApiResponse.created(res, result)
}

export async function mine(req, res) {
  const result = await waitlist.listMyWaitlist(
    req.auth.userId
  )

  return ApiResponse.success(res, result)
}

export async function offers(req, res) {
  const result = await waitlist.listMyOffers(
    req.auth.userId
  )

  return ApiResponse.success(res, result)
}

export async function manage(req, res) {
  const result = await waitlist.listBusinessWaitlist(
    req.tenant.businessId
  )

  return ApiResponse.success(res, result)
}

export async function withdraw(req, res) {
  const result = await waitlist.withdrawWaitlist({
    businessId: req.validated.params.businessId,
    userId: req.auth.userId,
    entryId: req.validated.params.id,
  })

  return ApiResponse.success(res, result)
}

export async function accept(req, res) {
  const result = await waitlist.acceptOffer({
    businessId: req.validated.params.businessId,
    userId: req.auth.userId,
    offerId: req.validated.params.id,
  })

  return ApiResponse.success(res, result)
}

export async function decline(req, res) {
  const result = await waitlist.declineOffer({
    businessId: req.validated.params.businessId,
    userId: req.auth.userId,
    offerId: req.validated.params.id,
  })

  return ApiResponse.success(res, result)
}