import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import getChatData from '../api/chat.js'
import useAuthStore from '../stores/authStore.js'
import useLogout from './useLogout.js'

export default function useChatData() {
  const token = useAuthStore((state) => state.token)
  const logout = useLogout()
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

  useEffect(() => {
    if (useAuthStore.getState().token === token
      && (channels.error?.status === 401 || messages.error?.status === 401)) {
      logout()
    }
  }, [channels.error, messages.error, logout, token])

  return { channels, messages, logout }
}
