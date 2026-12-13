
import { createServer } from 'node:http'

import { env } from './config/env.js'
import app from './app.js'

import {
  connectDB,
  disconnectDB,
} from './config/db.js'

import { User } from './models/User.js'
import { Session } from './models/Session.js'
import { Business } from './models/Business.js'
import { Membership } from './models/Membership.js'
import { SchedulingGuard } from './models/SchedulingGuard.js'
import { Service } from './models/Service.js'
import { StaffProfile } from './models/StaffProfile.js'

import {
  AvailabilityException,
} from './models/AvailabilityException.js'

import { Appointment } from './models/Appointment.js'
import { SlotReservation } from './models/SlotReservation.js'
import { IdempotencyKey } from './models/IdempotencyKey.js'
import { WaitlistEntry } from './models/WaitlistEntry.js'
import { AppointmentOffer } from './models/AppointmentOffer.js'

import { Notification } from './models/Notification.js'
import { ActivityLog } from './models/ActivityLog.js'

import {
  startWaitlistJob,
} from './jobs/waitlist.job.js'

import {
  createRealtimeServer,
} from './config/socket.js'

const PORT = env.PORT

let server
let realtime
let isShuttingDown = false
let stopWaitlistJob = () => {}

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
      Appointment.createIndexes(),
      SlotReservation.createIndexes(),
      IdempotencyKey.createIndexes(),
      WaitlistEntry.createIndexes(),
      AppointmentOffer.createIndexes(),
      Notification.createIndexes(),
      ActivityLog.createIndexes(),
    ])

    console.log('Database indexes initialized')

    // Express and Socket.IO share this server.

    server = createServer(app)

    realtime = createRealtimeServer(server)

    server.on('error', error => {
      console.error(
        'HTTP server error:',
        error.code || error.name
      )

      void shutdown('HTTP_ERROR', 1)
    })

    server.listen(PORT, () => {
      console.log('-----------------------------------')
      console.log('BookSync Backend')
      console.log(`Environment: ${env.NODE_ENV}`)
      console.log(`Server: http://localhost:${PORT}`)
      console.log('Socket path: /api/v1/socket.io')
      console.log('-----------------------------------')

      stopWaitlistJob = startWaitlistJob()
    })

  } catch (error) {
    console.error('Application startup failed:', {
      name: error.name,
      code: error.code,
      codeName: error.codeName,
    })

    await shutdown('STARTUP_ERROR', 1)
  }
}

async function shutdown(signal, exitCode = 0) {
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
    await stopWaitlistJob()

    if (realtime) {
      // Socket.IO closes its attached HTTP server.
      await realtime.close()

    } else if (server?.listening) {
      await new Promise((resolve, reject) => {
        server.close(error => {
          if (error) reject(error)
          else resolve()
        })
      })
    }

    await disconnectDB()

    clearTimeout(timeout)

    console.log('BookSync shutdown completed')

    process.exit(exitCode)

  } catch (error) {
    console.error(
      'Shutdown failed:',
      error.name
    )

    process.exit(1)
  }
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))

startServer()
