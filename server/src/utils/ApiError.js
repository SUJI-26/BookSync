
export class ApiError extends Error {
  constructor(
    statusCode,
    message,
    code = 'API_ERROR',
    details = null
  ) {
    super(message)

    this.name = 'ApiError'
    this.statusCode = statusCode
    this.code = code
    this.details = details

    Error.captureStackTrace(this, this.constructor)
  }

  static badRequest(message, details = null) {
    return new ApiError(400, message, 'BAD_REQUEST', details)
  }

  static unauthorized(message = 'Authentication required') {
    return new ApiError(401, message, 'UNAUTHORIZED')
  }

  static forbidden(message = 'Permission denied') {
    return new ApiError(403, message, 'FORBIDDEN')
  }

  static notFound(message = 'Resource not found') {
    return new ApiError(404, message, 'NOT_FOUND')
  }

  static conflict(message, code = 'CONFLICT') {
    return new ApiError(409, message, code)
  }

  static validation(message, details = null) {
    return new ApiError(
      422,
      message,
      'VALIDATION_ERROR',
      details
    )
  }
}
