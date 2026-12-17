import { createRoot } from 'react-dom/client'
import { io } from 'socket.io-client'
import init from './init.jsx'

const socket = io()

async function start() {
  const app = await init(socket)
  createRoot(document.getElementById('root')).render(app)
}

start().catch((error) => {
  socket.disconnect()
  console.error('Не удалось запустить приложение:', error)
})

if (import.meta.hot) {
  import.meta.hot.dispose(() => socket.disconnect())
}
