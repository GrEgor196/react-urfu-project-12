import { MantineProvider } from '@mantine/core'
import { BrowserRouter } from 'react-router'
import '@mantine/core/styles.css'
import App from './App.jsx'

export default async function init(socket) {
  return (
    <MantineProvider>
      <BrowserRouter>
        <App socket={socket} />
      </BrowserRouter>
    </MantineProvider>
  )
}
