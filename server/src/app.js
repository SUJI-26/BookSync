
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import cookieParser from 'cookie-parser'

import { env } from './config/env.js'
import { isDatabaseConnected } from './config/db.js'

import { ApiResponse } from './utils/ApiResponse.js'

import { requestId } from './middleware/requestId.js'
import { createApiLimiter } from './middleware/rateLimiter.js'

import {
  createCatalogRouter,
} from './routes/catalog.routes.js'

import {
  notFound,
  errorHandler,
} from './middleware/errorHandler.js'

import {
  createBusinessRouter,
} from './routes/business.routes.js'

import { createAuthRouter } from './routes/auth.routes.js'
import { createUserRouter } from './routes/user.routes.js'

export function createApp({ rateLimitMax = 300 } = {}) {
  const app = express()

  app.disable('x-powered-by')

  app.use(requestId)

  app.use(helmet())

  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
      exposedHeaders: ['X-Request-Id'],
    })
  )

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

  app.use('/api', createApiLimiter(rateLimitMax))

  app.use(express.json({ limit: '100kb' }))

  app.use(
    express.urlencoded({
      extended: false,
      limit: '100kb',
    })
  )

  app.use(cookieParser())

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
        status: isReady ? 'ready' : 'unavailable',
        database: isReady ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString(),
      },
    })
  })

  // Authentication and user routes
  app.use('/api/v1/auth', createAuthRouter())

  app.use('/api/v1/users', createUserRouter())

  app.use('/api/v1/businesses', createBusinessRouter())

  app.use('/api/v1/businesses', createCatalogRouter())

  // Future business routes

  app.use(notFound)
  app.use(errorHandler)

  return app
}

export default createApp()
