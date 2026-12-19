import { Route, Routes } from 'react-router'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import ChatPage from './pages/ChatPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'

export default function App({ socket }) {
  return (
    <Routes>
      <Route path="/" element={<ProtectedRoute><ChatPage socket={socket} /></ProtectedRoute>} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
