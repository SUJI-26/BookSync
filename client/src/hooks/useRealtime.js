
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { io } from 'socket.io-client'

import { getCurrentUser } from '../services/auth.js'

import {
  SESSION_REFRESHED_EVENT,
} from '../services/api.js'

export function useRealtime(userId) {
  const queryClient = useQueryClient()

  const [status, setStatus] = useState('connecting')

  useEffect(() => {
    if (!userId) return

    let disposed = false
    let recoveryAttempted = false

    const socket = io({
      path: '/api/v1/socket.io',

      withCredentials: true,

      autoConnect: false,

      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,

      timeout: 10000,
    })

    function refreshData() {
      for (const key of [
        'notifications',
        'appointments',
        'waitlist',
        'offers',
        'admin',
        'availability',
      ]) {
        void queryClient.invalidateQueries({
          queryKey: [key],
        })
      }
    }

    function reconnectAfterRefresh() {
      if (disposed) return

      socket.disconnect()
      socket.connect()
    }

    async function recoverSession() {
      if (disposed || recoveryAttempted) return

      recoveryAttempted = true

      try {
        const user = await getCurrentUser()

        if (disposed) return

        if (user.id !== userId) {
          socket.disconnect()

          void queryClient.invalidateQueries({
            queryKey: ['auth', 'me'],
          })

          return
        }

        if (!socket.connected && !socket.active) {
          socket.connect()
        }

      } catch (error) {
        if (disposed) return

        setStatus('offline')

        if (error.status === 401) {
          socket.disconnect()

          void queryClient.invalidateQueries({
            queryKey: ['auth', 'me'],
          })
        }
      }
    }

    function handleConnect() {
      if (disposed) return

      recoveryAttempted = false

      setStatus('connected')

      // Recover data missed during disconnection.
      refreshData()
    }

    function handleDisconnect(reason) {
      if (disposed) return

      setStatus('offline')

      if (reason === 'io server disconnect') {
        void recoverSession()
      }
    }

    function handleConnectError() {
      if (disposed) return

      setStatus('offline')

      void recoverSession()
    }

    function retryConnection() {
      if (
        !disposed &&
        document.visibilityState === 'visible' &&
        !socket.connected &&
        !socket.active
      ) {
        recoveryAttempted = false
        socket.connect()
      }
    }

    socket.on('connect', handleConnect)
    socket.on('disconnect', handleDisconnect)
    socket.on('connect_error', handleConnectError)

    socket.on(
      'notifications:refresh',
      refreshData
    )

    window.addEventListener(
      SESSION_REFRESHED_EVENT,
      reconnectAfterRefresh
    )

    document.addEventListener(
      'visibilitychange',
      retryConnection
    )

    window.addEventListener(
      'online',
      retryConnection
    )

    socket.connect()

    return () => {
      disposed = true

      window.removeEventListener(
        SESSION_REFRESHED_EVENT,
        reconnectAfterRefresh
      )

      document.removeEventListener(
        'visibilitychange',
        retryConnection
      )

      window.removeEventListener(
        'online',
        retryConnection
      )

      socket.removeAllListeners()
      socket.disconnect()
    }
  }, [userId, queryClient])

  return status
}
