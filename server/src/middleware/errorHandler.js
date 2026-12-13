
import { ApiError } from '../utils/ApiError.js'

export function notFound(req, res, next) {
  next(
    new ApiError(
      404,
      'Requested route was not found',
      'ROUTE_NOT_FOUND'
    )
  )
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err)
  }

  let status = 500
  let code = 'INTERNAL_SERVER_ERROR'
  let message = 'Something went wrong'
  let details = null

  if (
    err instanceof ApiError &&
    Number.isInteger(err.statusCode) &&
    err.statusCode >= 400 &&
    err.statusCode < 500
  ) {
    status = err.statusCode
    code = err.code
    message = err.message
    details = err.details

  } else if (err.type === 'entity.parse.failed') {
    status = 400
    code = 'INVALID_JSON'
    message = 'Request body contains invalid JSON'

  } else if (err.type === 'entity.too.large') {
    status = 413
    code = 'PAYLOAD_TOO_LARGE'
    message = 'Request body is too large'

  } else if (err.code === 11000) {
    status = 409
    code = 'DUPLICATE_RESOURCE'
    message = 'A resource with these values already exists'

  } else if (
    err.name === 'ValidationError' ||
    err.name === 'CastError'
  ) {
    status = 422
    code = 'VALIDATION_ERROR'
    message = 'Invalid resource data'

  } else if (
    Number.isInteger(err.status) &&
    err.status >= 400 &&
    err.status < 500
  ) {
    status = err.status
    code = 'INVALID_REQUEST'
    message = 'Invalid request'
  }

  if (status >= 500) {
    console.error({
      requestId: req.id,
      name: err.name,
      status,
    })
  }

  return res.status(status).json({
    success: false,
    error: {
      code,
      message,
      ...(details === null ? {} : { details }),
    },
    requestId: req.id,
  })
}
