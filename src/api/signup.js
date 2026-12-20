import ApiError from './ApiError.js'
import apiRoutes from './routes.js'

export default async function signup({ username, password }) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)
  try {
    const response = await fetch(apiRoutes.signup(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
      signal: controller.signal,
    })
    if (response.status === 409) {
      throw new ApiError('usernameTaken', 409)
    }
    if (!response.ok) throw new ApiError('signupFailed', response.status)
    const data = await response.json()
    if (typeof data?.token !== 'string' || !data.token || typeof data.username !== 'string') {
      throw new ApiError('signupInvalidResponse')
    }
    return { token: data.token, username: data.username }
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError('signupUnconfirmed')
  } finally {
    clearTimeout(timeout)
  }
}
