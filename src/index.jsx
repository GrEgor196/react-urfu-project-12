import { createRoot } from 'react-dom/client'
import { io } from 'socket.io-client'
import { initializeMonitoring, reportUnexpectedError } from './monitoring.js'

let socket

async function start() {
  await initializeMonitoring()
  socket = io()
  const { default: init } = await import('./init.jsx')
  const app = await init(socket)
  createRoot(document.getElementById('root'), {
    onUncaughtError: (error) => reportUnexpectedError(error, { area: 'react-root' }),
    onRecoverableError: (error) => reportUnexpectedError(error, { area: 'react-recoverable' }),
  }).render(app)
}

start().catch((error) => {
  socket?.disconnect()
  reportUnexpectedError(error, { area: 'startup' })
  console.error(error)
})

if (import.meta.hot) {
  import.meta.hot.dispose(() => socket?.disconnect())
}
