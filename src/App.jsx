import { useTranslation } from 'react-i18next'
import { Route, Routes } from 'react-router'
import { lazy, Suspense } from 'react'
import { Loader } from '@mantine/core'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import Header from './components/Header.jsx'

const LoginPage = lazy(() => import('./pages/LoginPage.jsx'))
const SignupPage = lazy(() => import('./pages/SignupPage.jsx'))
const ChatPage = lazy(() => import('./pages/ChatPage.jsx'))

export default function App({ socket }) {
  const { t } = useTranslation()
  return (
    <>
      <Header />
      <Routes>
        <Route path="/" element={
          <ProtectedRoute>
            <Suspense fallback={<Loader role="status" aria-label={t('loading.chat')} />}>
              <ChatPage socket={socket} />
            </Suspense>
          </ProtectedRoute>
        } />
        <Route path="/login" element={
          <Suspense fallback={<Loader role="status" aria-label={t('loading.login')} />}>
            <LoginPage />
          </Suspense>
        } />
        <Route path="/signup" element={
          <Suspense fallback={<Loader role="status" aria-label={t('loading.signup')} />}>
            <SignupPage />
          </Suspense>
        } />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  )
}
