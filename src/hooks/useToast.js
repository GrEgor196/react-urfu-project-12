import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { notifications } from '@mantine/notifications'
import useAppStores from '../stores/StoresContext.js'

export default function useToast() {
  const { t } = useTranslation()
  const { notificationsStore } = useAppStores()
  return useMemo(() => {
    const show = (message, options) => notifications.show({
      message,
      role: 'status',
      'aria-label': t('notifications.label'),
      closeButtonProps: { 'aria-label': t('notifications.close') },
      ...options,
    }, notificationsStore)

    return {
      loadError: () => show(t('notifications.loadError'), { id: 'chat-load-error', color: 'red' }),
      hideLoadError: () => notifications.hide('chat-load-error', notificationsStore),
      connectionError: () => show(t('notifications.connectionError'), { id: 'connection-error', color: 'red', autoClose: false }),
      hideConnectionError: () => notifications.hide('connection-error', notificationsStore),
      channelSuccess: (type) => show(t(`notifications.channel.${type}`), { color: 'green' }),
    }
  }, [t, notificationsStore])
}
