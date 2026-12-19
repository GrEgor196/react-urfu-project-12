import { Route, Routes } from 'react-router'
import { lazy, Suspense } from 'react'
import { Loader } from '@mantine/core'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import ChatPage from './pages/ChatPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'

const LoginPage = lazy(() => import('./pages/LoginPage.jsx'))

export default function App({ socket }) {
  return (
    <Routes>
      <Route path="/" element={<ProtectedRoute><ChatPage socket={socket} /></ProtectedRoute>} />
      <Route path="/login" element={
        <Suspense fallback={<Loader role="status" aria-label="Загрузка страницы входа" />}>
          <LoginPage />
        </Suspense>
      } />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
