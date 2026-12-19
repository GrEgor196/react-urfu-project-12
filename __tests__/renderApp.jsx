import { afterEach } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from '../src/App.jsx'

const clients = new Set()

afterEach(() => {
  cleanup()
  clients.forEach((client) => client.clear())
  clients.clear()
})

export default function renderApp(path = '/') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  })
  clients.add(queryClient)
  return {
    ...render(
      <MantineProvider env="test">
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={[path]}>
            <App />
          </MemoryRouter>
        </QueryClientProvider>
      </MantineProvider>,
    ),
    queryClient,
  }
}
