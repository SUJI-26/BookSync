
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import cookieParser from 'cookie-parser'

import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { env } from './config/env.js'
import { isDatabaseConnected } from './config/db.js'

import { ApiResponse } from './utils/ApiResponse.js'

import { requestId } from './middleware/requestId.js'
import { createApiLimiter } from './middleware/rateLimiter.js'

import {
  notFound,
  errorHandler,
} from './middleware/errorHandler.js'

import { createAuthRouter } from './routes/auth.routes.js'
import { createUserRouter } from './routes/user.routes.js'
import { createBusinessRouter } from './routes/business.routes.js'
import { createCatalogRouter } from './routes/catalog.routes.js'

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

import {
  createNotificationRouter,
  createDashboardRouter,
} from './routes/dashboard.routes.js'

// PRODUCTION FRONTEND PATH

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const clientDist = path.resolve(
  __dirname,
  '../../client/dist'
)

export function createApp({
  rateLimitMax = 300,
} = {}) {
  const app = express()

  const isProduction =
    env.NODE_ENV === 'production'

  app.disable('x-powered-by')

  if (isProduction) {
    // Initial single-proxy configuration.
    // Verify client IP handling on the hosting platform.
    app.set('trust proxy', 1)
  }

  app.use(requestId)

  // SECURITY HEADERS

  if (isProduction) {
    const origin = new URL(env.CLIENT_URL).origin

    const socketOrigin = origin.replace(
      /^http/,
      'ws'
    )

    app.use(
      helmet({
        contentSecurityPolicy: {
          directives: {
            connectSrc: [
              "'self'",
              origin,
              socketOrigin,
            ],
          },
        },
      })
    )
  } else {
    app.use(helmet())
  }

  app.use(
    cors({
      origin: new URL(env.CLIENT_URL).origin,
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

  // API RATE LIMITING

  app.use(
    '/api',
    createApiLimiter(rateLimitMax)
  )

  // BODY PARSING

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

  // DEVELOPMENT ROOT ENDPOINT

  if (!isProduction) {
    app.get('/', (req, res) => {
      return res.status(200).json({
        success: true,
        message: 'Welcome to BookSync API',
        version: '1.0.0',
      })
    })
  }

  // HEALTH CHECK

  app.get('/api/v1/health', (req, res) => {
    return ApiResponse.success(res, {
      service: 'BookSync API',
      status: 'healthy',
      timestamp: new Date().toISOString(),
    })
  })

  // DATABASE READINESS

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

  // AUTHENTICATION AND USER ROUTES

  app.use(
    '/api/v1/auth',
    createAuthRouter()
  )

  app.use(
    '/api/v1/users',
    createUserRouter()
  )

  // BUSINESS ROUTES

  app.use(
    '/api/v1/businesses',
    createBusinessRouter()
  )

  app.use(
    '/api/v1/businesses',
    createCatalogRouter()
  )

  app.use(
    '/api/v1/businesses',
    createAppointmentRouter()
  )

  app.use(
    '/api/v1/businesses',
    createLifecycleRouter()
  )

  app.use(
    '/api/v1/businesses',
    createWaitlistRouter()
  )

  app.use(
    '/api/v1/businesses',
    createDashboardRouter()
  )

  // CUSTOMER ROUTES

  app.use(
    '/api/v1/me',
    createMyAppointmentRouter()
  )

  app.use(
    '/api/v1/me',
    createMyWaitlistRouter()
  )

  app.use(
    '/api/v1/me',
    createNotificationRouter()
  )

  // UNKNOWN API ROUTES MUST RETURN JSON ERRORS

  app.use('/api', notFound)

  // PRODUCTION REACT APPLICATION

  if (isProduction) {
    app.use(
      express.static(clientDist, {
        index: false,
        dotfiles: 'deny',

        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader(
              'Cache-Control',
              'no-cache'
            )
          }
        },
      })
    )

    // React Router fallback.
    // Enables direct navigation and page refresh.

    app.get('/{*splat}', (req, res, next) => {
      if (
        path.extname(req.path) ||
        !req.accepts('html')
      ) {
        return next()
      }

      res.setHeader(
        'Cache-Control',
        'no-cache'
      )

      return res.sendFile(
        path.join(clientDist, 'index.html')
      )
    })
  }

  // GLOBAL ERROR HANDLING

  app.use(notFound)
  app.use(errorHandler)

  return app
}

export default createApp()
