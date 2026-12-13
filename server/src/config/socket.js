
import { Server } from 'socket.io'
import cookieParser from 'cookie-parser'
import jwt from 'jsonwebtoken'

import { env } from './env.js'

import { authenticate } from '../middleware/authenticate.js'

import { Notification } from '../models/Notification.js'
import { Session } from '../models/Session.js'
import { User } from '../models/User.js'

function userRoom(userId) {
  return `user:${userId}`
}

export function createRealtimeServer(httpServer) {
  const origin = new URL(env.CLIENT_URL).origin

  const io = new Server(httpServer, {
    // Existing access cookie uses /api/v1 path.
    path: '/api/v1/socket.io',

    cors: {
      origin,
      credentials: true,
    },

    allowRequest: (req, callback) => {
      const requestOrigin = req.headers.origin

      callback(
        null,
        !requestOrigin || requestOrigin === origin
      )
    },

    maxHttpBufferSize: 10000,
  })

  // Reuse existing cookie parsing.
  io.engine.use(cookieParser())

  // Reuse existing HTTP authentication
  // during the initial socket handshake.
  io.engine.use((req, res, next) => {
    if (req._query?.sid !== undefined) {
      return next()
    }

    Promise.resolve()
      .then(() => authenticate(req, res, next))
      .catch(next)
  })

  // Prevent unauthenticated socket connections.
  io.use((socket, next) => {
    const auth = socket.request.auth

    if (!auth?.userId || !auth?.sessionId) {
      return next(
        new Error('Authentication required')
      )
    }

    // Token has already been verified by authenticate().
    // Decode is used only to obtain its expiry.
    const claims = jwt.decode(
      socket.request.cookies?.booksync_access || ''
    )

    if (!Number.isFinite(claims?.exp)) {
      return next(
        new Error('Invalid access token')
      )
    }

    socket.data.userId = String(auth.userId)
    socket.data.sessionId = String(auth.sessionId)
    socket.data.expiresAt = claims.exp * 1000

    next()
  })

  io.on('connection', socket => {
    // Room is determined by authenticated identity,
    // never by a user-supplied room name.

    socket.join(
      userRoom(socket.data.userId)
    )

    const remainingMs =
      socket.data.expiresAt - Date.now()

    if (remainingMs <= 0) {
      socket.disconnect(true)
      return
    }

    const expiryTimer = setTimeout(() => {
      socket.disconnect(true)
    }, remainingMs)

    socket.on('disconnect', () => {
      clearTimeout(expiryTimer)
    })

    socket.emit('notifications:refresh')
  })

  // ==========================================
  // PERSISTENT NOTIFICATION DISPATCHER
  // ==========================================

  let stopped = false
  let activeRun = null

  async function dispatchNotifications() {
    const pending = await Notification.find({
      dispatchedAt: null,
    })
      .sort({ createdAt: 1, _id: 1 })
      .limit(100)
      .select('_id userId')
      .lean()

    // Group multiple notification records
    // belonging to the same recipient.

    const groups = new Map()

    for (const item of pending) {
      const userId = String(item.userId)

      if (!groups.has(userId)) {
        groups.set(userId, [])
      }

      groups.get(userId).push(item._id)
    }

    for (const [userId, ids] of groups) {
      const members =
        io.sockets.adapter.rooms.get(
          userRoom(userId)
        ) || []

      for (const socketId of members) {
        const socket =
          io.sockets.sockets.get(socketId)

        if (!socket) continue

        // Recheck session validity before delivery.
        const validSession = await Session.exists({
          _id: socket.data.sessionId,
          userId,
          revokedAt: null,
          expiresAt: {
            $gt: new Date(),
          },
        })

        const validUser = await User.exists({
          _id: userId,
          isActive: true,
        })

        if (
          !validSession ||
          !validUser ||
          socket.data.expiresAt <= Date.now()
        ) {
          socket.disconnect(true)
          continue
        }

        // No private notification content in socket event.
        // Client retrieves it through authenticated REST API.
        socket.emit('notifications:refresh')
      }

      await Notification.updateMany(
        {
          _id: { $in: ids },
          dispatchedAt: null,
        },

        {
          $set: {
            dispatchedAt: new Date(),
          },
        }
      )
    }
  }

  function tick() {
    if (stopped || activeRun) return

    activeRun = dispatchNotifications()
      .catch(error => {
        console.error({
          event: 'NOTIFICATION_DISPATCH_FAILED',
          error: error.name,
        })
      })
      .finally(() => {
        activeRun = null
      })
  }

  const timer = setInterval(tick, 5000)

  timer.unref()

  console.log('Socket.IO notification service initialized')

  async function close() {
    stopped = true

    clearInterval(timer)

    if (activeRun) {
      await activeRun
    }

    await new Promise(resolve => {
      io.close(() => resolve())
    })
  }

  return {
    io,
    close,
  }
}
