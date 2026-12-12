
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import { isDatabaseConnected } from './config/db.js'
import { env } from './config/env.js'

const app = express()

app.disable('x-powered-by')

// Security middleware
app.use(helmet())
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
)

// Request parsing
app.use(express.json({ limit: '100kb' }))

app.use(
  express.urlencoded({
    extended: false,
    limit: '100kb',
  })
)

// Request logging
app.use(
  morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev')
)

// Root route
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to BookSync API',
    version: '1.0.0',
  })
})

// Health check
app.get('/api/v1/health', (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      service: 'BookSync API',
      status: 'healthy',
      timestamp: new Date().toISOString(),
    },
  })
})

// Database readiness check
app.get('/api/v1/ready', (req, res) => {
  const isReady = isDatabaseConnected()

  res.status(isReady ? 200 : 503).json({
    success: isReady,
    data: {
      service: 'BookSync API',
      status: isReady ? 'ready' : 'unavailable',
      database: isReady ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    },
  })
})

// Not found handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: 'Requested route was not found',
    },
  })
})

// Global error handler
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err)
  }

  console.error(err.name)

  const statusCode =
    Number.isInteger(err.status) &&
    err.status >= 400 &&
    err.status < 500
      ? err.status
      : 500

  res.status(statusCode).json({
    success: false,
    error: {
      code:
        statusCode === 500
          ? 'INTERNAL_SERVER_ERROR'
          : 'INVALID_REQUEST',
      message:
        statusCode === 500
          ? 'Something went wrong'
          : 'Invalid request',
    },
  })
})

export default app
