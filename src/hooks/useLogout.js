import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import useAuthStore from '../stores/authStore.js'
import useChatStore from '../stores/chatStore.js'
import { notifications } from '@mantine/notifications'
import useAppStores from '../stores/StoresContext.js'

export default function useLogout() {
  const { notificationsStore } = useAppStores()
  const clearAuth = useAuthStore((state) => state.clearAuth)
  const reset = useChatStore((state) => state.reset)
  const queryClient = useQueryClient()

  return useCallback(() => {
    clearAuth()
    reset()
    queryClient.clear()
    notifications.clean(notificationsStore)
  }, [clearAuth, reset, queryClient, notificationsStore])
}
