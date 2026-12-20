import { createNotificationsStore } from '@mantine/notifications'
import { createAuthStore } from './authStore.js'
import { createChatStore } from './chatStore.js'

export default function createAppStores() {
  return {
    authStore: createAuthStore(),
    chatStore: createChatStore(),
    notificationsStore: createNotificationsStore(),
  }
}
