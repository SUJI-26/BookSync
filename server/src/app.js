
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import cookieParser from 'cookie-parser'

import { env } from './config/env.js'
import { isDatabaseConnected } from './config/db.js'

import { ApiResponse } from './utils/ApiResponse.js'

// MIDDLEWARE

import { requestId } from './middleware/requestId.js'

import {
  createApiLimiter,
} from './middleware/rateLimiter.js'

import {
  notFound,
  errorHandler,
} from './middleware/errorHandler.js'

// ROUTERS

import {
  createAuthRouter,
} from './routes/auth.routes.js'

import {
  createUserRouter,
} from './routes/user.routes.js'

import {
  createBusinessRouter,
} from './routes/business.routes.js'

import {
  createCatalogRouter,
} from './routes/catalog.routes.js'

import {
  createAppointmentRouter,
  createMyAppointmentRouter,
} from './routes/appointment.routes.js'

import {
  createLifecycleRouter,
} from './routes/lifecycle.routes.js'

import {
  createWaitlistRouter,
  createMyWaitlistRouter,
} from './routes/waitlist.routes.js'

// ==========================================
// CREATE EXPRESS APPLICATION
// ==========================================

export function createApp({
  rateLimitMax = 300,
} = {}) {
  const app = express()

  app.disable('x-powered-by')

  // REQUEST IDENTIFICATION

  app.use(requestId)

  // SECURITY

  app.use(helmet())

  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
      exposedHeaders: ['X-Request-Id'],
    })
  )

  // REQUEST LOGGING

  if (env.NODE_ENV !== 'test') {
    app.use(
      morgan((tokens, req, res) => [
        req.id,
        tokens.method(req, res),
        req.path,
        tokens.status(req, res),
        tokens['response-time'](req, res),
        'ms',
      ].join(' '))
    )
  }

  // RATE LIMITING

  app.use(
    '/api',
    createApiLimiter(rateLimitMax)
  )

  // REQUEST BODY PARSING

  app.use(
    express.json({
      limit: '100kb',
    })
  )

  app.use(
    express.urlencoded({
      extended: false,
      limit: '100kb',
    })
  )

  app.use(cookieParser())

  // ==========================================
  // SYSTEM ENDPOINTS
  // ==========================================

  app.get('/', (req, res) => {
    return res.status(200).json({
      success: true,
      message: 'Welcome to BookSync API',
      version: '1.0.0',
    })
  })

  app.get('/api/v1/health', (req, res) => {
    return ApiResponse.success(res, {
      service: 'BookSync API',
      status: 'healthy',
      timestamp: new Date().toISOString(),
    })
  })

  app.get('/api/v1/ready', (req, res) => {
    const isReady = isDatabaseConnected()

    return res.status(isReady ? 200 : 503).json({
      success: isReady,

      data: {
        service: 'BookSync API',

        status: isReady
          ? 'ready'
          : 'unavailable',

        database: isReady
          ? 'connected'
          : 'disconnected',

        timestamp: new Date().toISOString(),
      },
    })
  })

  // ==========================================
  // AUTHENTICATION AND USER ROUTES
  // ==========================================

  app.use(
    '/api/v1/auth',
    createAuthRouter()
  )

  app.use(
    '/api/v1/users',
    createUserRouter()
  )

  // ==========================================
  // BUSINESS ROUTES
  // ==========================================

  app.use(
    '/api/v1/businesses',
    createBusinessRouter()
  )

  // SERVICES AND STAFF

  app.use(
    '/api/v1/businesses',
    createCatalogRouter()
  )

  // AVAILABILITY AND APPOINTMENTS

  app.use(
    '/api/v1/businesses',
    createAppointmentRouter()
  )

  // CANCELLATION AND RESCHEDULING

  app.use(
    '/api/v1/businesses',
    createLifecycleRouter()
  )

  // AUTOMATED WAITLIST

  app.use(
    '/api/v1/businesses',
    createWaitlistRouter()
  )

  // ==========================================
  // CUSTOMER ROUTES
  // ==========================================

  app.use(
    '/api/v1/me',
    createMyAppointmentRouter()
  )

  app.use(
    '/api/v1/me',
    createMyWaitlistRouter()
  )

  // ==========================================
  // GLOBAL ERROR HANDLING
  // ==========================================

  app.use(notFound)

  app.use(errorHandler)

  return app
}

export default createApp()
