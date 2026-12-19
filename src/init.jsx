import { MantineProvider } from '@mantine/core'
import { BrowserRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@mantine/core/styles.css'
import App from './App.jsx'
import theme from './theme.js'

export default async function init(socket) {
  const queryClient = new QueryClient()
  return (
    <MantineProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <App socket={socket} />
        </BrowserRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}
