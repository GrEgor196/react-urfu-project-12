import { Navigate } from 'react-router'
import useAuthStore from '../stores/authStore.js'

export default function ProtectedRoute({ children }) {
  const token = useAuthStore((state) => state.token)

  return token ? children : <Navigate to="/login" replace />
}
