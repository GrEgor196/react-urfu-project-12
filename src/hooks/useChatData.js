import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import getChatData from '../api/chat.js'
import useAuthStore from '../stores/authStore.js'
import useChatStore from '../stores/chatStore.js'

export default function useChatData() {
  const token = useAuthStore((state) => state.token)
  const clearAuth = useAuthStore((state) => state.clearAuth)
  const reset = useChatStore((state) => state.reset)
  const queryClient = useQueryClient()
  const channels = useQuery({
    queryKey: ['chat', token, 'channels'],
    queryFn: ({ signal }) => getChatData('channels', token, signal),
    enabled: Boolean(token),
    retry: false,
  })
  const messages = useQuery({
    queryKey: ['chat', token, 'messages'],
    queryFn: ({ signal }) => getChatData('messages', token, signal),
    enabled: Boolean(token),
    retry: false,
  })

  const logout = () => {
    clearAuth()
    reset()
    queryClient.clear()
  }

  useEffect(() => {
    if (useAuthStore.getState().token === token
      && (channels.error?.status === 401 || messages.error?.status === 401)) {
      clearAuth()
      reset()
      queryClient.clear()
    }
  }, [channels.error, messages.error, clearAuth, reset, queryClient, token])

  return { channels, messages, logout }
}
