
import { env } from './config/env.js'
import app from './app.js'
import { connectDB, disconnectDB } from './config/db.js'
import { User } from './models/User.js'
import { Session } from './models/Session.js'
import { Business } from './models/Business.js'
import { Membership } from './models/Membership.js'
import {
  SchedulingGuard,
} from './models/SchedulingGuard.js'

import { Service } from './models/Service.js'
import { StaffProfile } from './models/StaffProfile.js'

import {
  AvailabilityException,
} from './models/AvailabilityException.js'





const PORT = env.PORT
let server
let isShuttingDown = false

async function startServer() {
  try {
    await connectDB()
   await Promise.all([
  User.createIndexes(),
  Session.createIndexes(),
  Business.createIndexes(),
  Membership.createIndexes(),
  SchedulingGuard.createIndexes(),
  Service.createIndexes(),
  StaffProfile.createIndexes(),
  AvailabilityException.createIndexes(),
])

console.log('Database indexes initialized')

console.log('Database indexes initialized')

console.log('Authentication indexes initialized')

    server = app.listen(PORT, () => {
      console.log('-----------------------------------')
      console.log('BookSync Backend')
      console.log(`Environment: ${env.NODE_ENV}`)
      console.log(`Server: http://localhost:${PORT}`)
      console.log('-----------------------------------')
    })

    server.on('error', async (error) => {
      console.error('HTTP server error:', error.code || error.name)
      await disconnectDB().catch(() => {})
      process.exit(1)
    })
  } catch (error) {
console.error('Application startup failed:', {
  name: error.name,
  code: error.code,
  codeName: error.codeName,
  message: error.message,
})
    await disconnectDB().catch(() => {})
    process.exit(1)
  }
}

async function shutdown(signal) {
  if (isShuttingDown) return

  isShuttingDown = true

  console.log(`${signal} received. Shutting down...`)

  const timeout = setTimeout(() => process.exit(1), 10000)
  timeout.unref()

  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error)
          else resolve()
        })
      })
    }

    await disconnectDB()
    clearTimeout(timeout)
    process.exit(0)
  } catch {
    process.exit(1)
  }
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))

startServer()
