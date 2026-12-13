
import { rateLimit } from 'express-rate-limit'

export function createApiLimiter(limit = 300) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,

    skip: req =>
      req.path === '/v1/health' ||
      req.path === '/v1/ready',

    handler: (req, res) => {
      return res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Try again later.',
        },
        requestId: req.id,
      })
    },
  })
}
