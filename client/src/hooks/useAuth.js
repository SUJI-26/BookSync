import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'

import {
  getCurrentUser,
  login,
  logout,
} from '../services/auth.js'

const AUTH_KEY = ['auth', 'me']

export function useAuth() {
  const queryClient = useQueryClient()

  const session = useQuery({
    queryKey: AUTH_KEY,

    queryFn: async () => {
      try {
        return await getCurrentUser()

      } catch (error) {
        if (error.status === 401) {
          return null
        }

        throw error
      }
    },

    staleTime: 60000,
    retry: false,
  })

  const loginMutation = useMutation({
    mutationFn: login,

    onSuccess: async user => {
      await queryClient.cancelQueries()

      queryClient.removeQueries({
        predicate: query =>
          query.queryKey[0] !== 'auth',
      })

      queryClient.setQueryData(
        AUTH_KEY,
        user
      )
    },
  })

  const logoutMutation = useMutation({
    mutationFn: async () => {
      try {
        await logout()
      } catch (error) {
        if (error.status !== 401) throw error
      }
    },

    onSuccess: async () => {
      await queryClient.cancelQueries()

      queryClient.removeQueries({
        predicate: query =>
          query.queryKey[0] !== 'auth',
      })

      queryClient.setQueryData(
        AUTH_KEY,
        null
      )
    },
  })

  return {
    user: session.data || null,

    isLoading: session.isPending,
    error: session.error,
    retry: session.refetch,

    login: loginMutation.mutateAsync,
    logout: logoutMutation.mutateAsync,

    isLoggingIn: loginMutation.isPending,
    isLoggingOut: logoutMutation.isPending,
  }
}