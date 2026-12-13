
import { env } from './config/env.js'
import app from './app.js'

import {
  connectDB,
  disconnectDB,
} from './config/db.js'

// DATABASE MODELS

import { User } from './models/User.js'
import { Session } from './models/Session.js'

import { Business } from './models/Business.js'
import { Membership } from './models/Membership.js'

import {
  SchedulingGuard,
} from './models/SchedulingGuard.js'

import { Service } from './models/Service.js'

import {
  StaffProfile,
} from './models/StaffProfile.js'

import {
  AvailabilityException,
} from './models/AvailabilityException.js'

import {
  Appointment,
} from './models/Appointment.js'

import {
  SlotReservation,
} from './models/SlotReservation.js'

import {
  IdempotencyKey,
} from './models/IdempotencyKey.js'

import {
  WaitlistEntry,
} from './models/WaitlistEntry.js'

import {
  AppointmentOffer,
} from './models/AppointmentOffer.js'

// BACKGROUND JOBS

import {
  startWaitlistJob,
} from './jobs/waitlist.job.js'

// SERVER STATE

const PORT = env.PORT

let server
let isShuttingDown = false
let stopWaitlistJob = () => {}

// ==========================================
// START SERVER
// ==========================================

async function startServer() {
  try {
    // Connect to MongoDB.

    await connectDB()

    // Initialize all database indexes.

    await Promise.all([
      User.createIndexes(),
      Session.createIndexes(),
      Business.createIndexes(),
      Membership.createIndexes(),
      SchedulingGuard.createIndexes(),
      Service.createIndexes(),
      StaffProfile.createIndexes(),
      AvailabilityException.createIndexes(),
      Appointment.createIndexes(),
      SlotReservation.createIndexes(),
      IdempotencyKey.createIndexes(),
      WaitlistEntry.createIndexes(),
      AppointmentOffer.createIndexes(),
    ])

    console.log('Database indexes initialized')

    // Start Express HTTP server.

    server = app.listen(PORT, () => {
      console.log('-----------------------------------')
      console.log('BookSync Backend')
      console.log(`Environment: ${env.NODE_ENV}`)
      console.log(`Server: http://localhost:${PORT}`)
      console.log('-----------------------------------')

      // Start background waitlist recovery worker.

      stopWaitlistJob = startWaitlistJob()
    })

    // Handle HTTP server errors.

    server.on('error', async error => {
      console.error(
        'HTTP server error:',
        error.code || error.name
      )

      stopWaitlistJob()

      await disconnectDB().catch(() => {})

      process.exit(1)
    })

  } catch (error) {
    console.error('Application startup failed:', {
      name: error.name,
      code: error.code,
      codeName: error.codeName,
    })

    stopWaitlistJob()

    await disconnectDB().catch(() => {})

    process.exit(1)
  }
}

// ==========================================
// GRACEFUL SHUTDOWN
// ==========================================

async function shutdown(signal) {
  if (isShuttingDown) return

  isShuttingDown = true

  console.log(
    `${signal} received. Shutting down...`
  )

  const timeout = setTimeout(() => {
    console.error('Graceful shutdown timed out')

    process.exit(1)
  }, 10000)

  timeout.unref()

  try {
    // Prevent new background job executions.

    stopWaitlistJob()

    // Stop accepting HTTP requests.

    if (server) {
      await new Promise((resolve, reject) => {
        server.close(error => {
          if (error) {
            reject(error)
          } else {
            resolve()
          }
        })
      })
    }

    // Close MongoDB connection.

    await disconnectDB()

    clearTimeout(timeout)

    console.log('BookSync shutdown completed')

    process.exit(0)

  } catch (error) {
    console.error(
      'Shutdown failed:',
      error.name
    )

    process.exit(1)
  }
}

// ==========================================
// PROCESS SIGNALS
// ==========================================

process.on('SIGINT', () => shutdown('SIGINT'))

process.on('SIGTERM', () => shutdown('SIGTERM'))

// START APPLICATION

startServer()
