
import { ApiError } from '../utils/ApiError.js'

export function validate(schemas) {
  return (req, res, next) => {
    const parsed = {}

    for (const [source, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(req[source])

      if (!result.success) {
        return next(
          ApiError.validation(
            'Request validation failed',
            result.error.issues.map(issue => ({
              source,
              path: issue.path.map(String).join('.'),
              code: issue.code,
            }))
          )
        )
      }

      parsed[source] = result.data
    }

    req.validated = {
      ...req.validated,
      ...parsed,
    }

    next()
  }
}
