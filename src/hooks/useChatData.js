import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import getChatData from '../api/chat.js'
import apiRoutes from '../api/routes.js'
import useAuthStore from '../stores/authStore.js'
import useLogout from './useLogout.js'
import useToast from './useToast.js'
import useAppStores from '../stores/StoresContext.js'

export default function useChatData() {
  const { authStore } = useAppStores()
  const token = useAuthStore((state) => state.token)
  const logout = useLogout()
  const toast = useToast()
  const errorNotified = useRef(false)
  const channels = useQuery({
    queryKey: ['chat', token, 'channels'],
    queryFn: ({ signal }) => getChatData(apiRoutes.channels, token, signal),
    enabled: Boolean(token),
    retry: false,
  })
  const messages = useQuery({
    queryKey: ['chat', token, 'messages'],
    queryFn: ({ signal }) => getChatData(apiRoutes.messages, token, signal),
    enabled: Boolean(token),
    retry: false,
  })

  useEffect(() => {
    if (authStore.getState().token === token
      && (channels.error?.status === 401 || messages.error?.status === 401)) {
      logout()
    }
  }, [channels.error, messages.error, logout, token, authStore])

  useEffect(() => {
    if (authStore.getState().token !== token || !token) return
    if (channels.error?.status === 401 || messages.error?.status === 401) return
    if ((channels.isError || messages.isError) && !errorNotified.current) {
      errorNotified.current = true
      toast.loadError()
    } else if (channels.isSuccess && messages.isSuccess) {
      errorNotified.current = false
      toast.hideLoadError()
    }
  }, [channels.isError, messages.isError, channels.isSuccess, messages.isSuccess, channels.error, messages.error, token, toast, authStore])

  return { channels, messages, logout }
}
