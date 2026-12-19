import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import useAuthStore from '../stores/authStore.js'
import useChatStore from '../stores/chatStore.js'
import { notifications } from '@mantine/notifications'

export default function useLogout() {
  const clearAuth = useAuthStore((state) => state.clearAuth)
  const reset = useChatStore((state) => state.reset)
  const queryClient = useQueryClient()

  return useCallback(() => {
    clearAuth()
    reset()
    queryClient.clear()
    notifications.clean()
  }, [clearAuth, reset, queryClient])
}
