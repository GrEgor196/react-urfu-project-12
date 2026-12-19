import { afterEach } from 'vitest'
import { EventEmitter } from 'node:events'
import { cleanup, render } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from '../src/App.jsx'
import theme from '../src/theme.js'
import { I18nextProvider } from 'react-i18next'
import createI18n from '../src/i18n.js'
import AppNotifications from '../src/components/AppNotifications.jsx'
import { notifications } from '@mantine/notifications'

const i18n = await createI18n()

const clients = new Set()

afterEach(() => {
  cleanup()
  clients.forEach((client) => client.clear())
  clients.clear()
  notifications.clean()
})

export default function renderApp(path = '/', socket = Object.assign(new EventEmitter(), { connected: true })) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  })
  clients.add(queryClient)
  return {
    ...render(
      <I18nextProvider i18n={i18n}>
        <MantineProvider env="test" theme={theme}>
          <QueryClientProvider client={queryClient}>
            <AppNotifications socket={socket} />
            <MemoryRouter initialEntries={[path]}>
              <App socket={socket} />
            </MemoryRouter>
          </QueryClientProvider>
        </MantineProvider>
      </I18nextProvider>,
    ),
    queryClient,
    socket,
  }
}
