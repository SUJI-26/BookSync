import { useQuery } from '@tanstack/react-query'
import { getSystemStatus } from '../services/system.service'

export function useSystemStatus() {
  return useQuery({
    queryKey: ['system-status'],
    queryFn: getSystemStatus,
    refetchInterval: 15000,
    retry: false,
  })
}