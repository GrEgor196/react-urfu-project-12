import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import useAuthStore from '../stores/authStore.js'
import cacheMessage from '../utils/messageCache.js'
import cacheChannel from '../utils/channelCache.js'
import useAppStores from '../stores/StoresContext.js'

export default function useChatSocket(socket) {
  const stores = useAppStores()
  const { authStore } = stores
  const token = useAuthStore((state) => state.token)
  const queryClient = useQueryClient()
  const subscribe = useCallback((onChange) => {
    if (!socket) return () => {}
    socket.on('connect', onChange)
    socket.on('disconnect', onChange)
    socket.on('connect_error', onChange)
    return () => {
      socket.off('connect', onChange)
      socket.off('disconnect', onChange)
      socket.off('connect_error', onChange)
    }
  }, [socket])
  const connected = useSyncExternalStore(subscribe, () => Boolean(socket?.connected), () => false)

  useEffect(() => {
    if (!socket || !token) return
    let active = true
    const isCurrentSession = () => active && authStore.getState().token === token
    const onMessage = async (message) => {
      if (!isCurrentSession() || !message?.id) return
      await cacheMessage(queryClient, token, message, stores)
      if (isCurrentSession()) {
        // A fresh snapshot also covers messages missed during an in-flight request.
        await queryClient.invalidateQueries({ queryKey: ['chat', token, 'messages'] })
      }
    }
    const onConnect = () => {
      if (isCurrentSession()) {
        queryClient.invalidateQueries({ queryKey: ['chat', token] })
      }
    }
    const onChannel = (type) => async (channel) => {
      if (!isCurrentSession() || !channel?.id) return
      await cacheChannel(queryClient, token, type, channel, stores)
      if (isCurrentSession()) {
        queryClient.invalidateQueries({ queryKey: ['chat', token] })
      }
    }
    const onNewChannel = onChannel('add')
    const onRenameChannel = onChannel('rename')
    const onRemoveChannel = onChannel('remove')
    socket.on('newMessage', onMessage)
    socket.on('connect', onConnect)
    socket.on('newChannel', onNewChannel)
    socket.on('renameChannel', onRenameChannel)
    socket.on('removeChannel', onRemoveChannel)

    return () => {
      active = false
      socket.off('newMessage', onMessage)
      socket.off('connect', onConnect)
      socket.off('newChannel', onNewChannel)
      socket.off('renameChannel', onRenameChannel)
      socket.off('removeChannel', onRemoveChannel)
    }
  }, [socket, token, queryClient, authStore, stores])

  return connected
}
