import { MantineProvider } from '@mantine/core'
import '@mantine/core/styles.css'
import App from './App.jsx'

export default async function init(socket) {
  return (
    <MantineProvider>
      <App socket={socket} />
    </MantineProvider>
  )
}
