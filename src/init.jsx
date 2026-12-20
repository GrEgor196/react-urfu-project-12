import { MantineProvider } from '@mantine/core'
import { BrowserRouter } from 'react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import '@mantine/core/styles.css'
import '@mantine/notifications/styles.css'
import App from './App.jsx'
import theme from './theme.js'
import { I18nextProvider } from 'react-i18next'
import createI18n from './i18n.js'
import AppNotifications from './components/AppNotifications.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import createQueryClient from './queryClient.js'

export default async function init(socket) {
  const i18n = await createI18n()
  document.title = i18n.t('app.name')
  document.documentElement.lang = i18n.resolvedLanguage
  const queryClient = createQueryClient()
  return (
    <I18nextProvider i18n={i18n}>
      <MantineProvider theme={theme}>
        <QueryClientProvider client={queryClient}>
          <ErrorBoundary>
            <AppNotifications socket={socket} />
            <BrowserRouter>
              <App socket={socket} />
            </BrowserRouter>
          </ErrorBoundary>
        </QueryClientProvider>
      </MantineProvider>
    </I18nextProvider>
  )
}
