import { useEffect, useRef } from 'react'
import { Notifications } from '@mantine/notifications'
import useAuthStore from '../stores/authStore.js'
import useToast from '../hooks/useToast.js'
import useAppStores from '../stores/StoresContext.js'

export default function AppNotifications({ socket }) {
  const { notificationsStore } = useAppStores()
  const token = useAuthStore((state) => state.token)
  const warned = useRef(false)
  const toast = useToast()

  useEffect(() => {
    const syncConnection = () => {
      const disconnected = navigator.onLine === false || Boolean(token && socket && !socket.connected)
      if (disconnected && !warned.current) {
        warned.current = true
        toast.connectionError()
      } else if (!disconnected) {
        warned.current = false
        toast.hideConnectionError()
      }
    }

    syncConnection()
    window.addEventListener('offline', syncConnection)
    window.addEventListener('online', syncConnection)
    socket?.on('connect', syncConnection)
    socket?.on('disconnect', syncConnection)
    socket?.on('connect_error', syncConnection)
    return () => {
      window.removeEventListener('offline', syncConnection)
      window.removeEventListener('online', syncConnection)
      socket?.off('connect', syncConnection)
      socket?.off('disconnect', syncConnection)
      socket?.off('connect_error', syncConnection)
    }
  }, [socket, token, toast])

  return <Notifications store={notificationsStore} position="top-right" limit={3} autoClose={5000} zIndex={1000} />
}
