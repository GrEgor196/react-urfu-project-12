import { Route, Routes } from 'react-router'
import { lazy, Suspense } from 'react'
import { Loader } from '@mantine/core'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import ChatPage from './pages/ChatPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import Header from './components/Header.jsx'

const LoginPage = lazy(() => import('./pages/LoginPage.jsx'))
const SignupPage = lazy(() => import('./pages/SignupPage.jsx'))

export default function App({ socket }) {
  return (
    <>
      <Header />
      <Routes>
        <Route path="/" element={<ProtectedRoute><ChatPage socket={socket} /></ProtectedRoute>} />
        <Route path="/login" element={
          <Suspense fallback={<Loader role="status" aria-label="Загрузка страницы входа" />}>
            <LoginPage />
          </Suspense>
        } />
        <Route path="/signup" element={
          <Suspense fallback={<Loader role="status" aria-label="Загрузка страницы регистрации" />}>
            <SignupPage />
          </Suspense>
        } />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  )
}
