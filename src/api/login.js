import ApiError from './ApiError.js'
import apiRoutes from './routes.js'

export default async function login(credentials) {
  let response
  try {
    response = await fetch(apiRoutes.login(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    })
  } catch {
    throw new ApiError('network')
  }

  if (response.status === 401) {
    throw new ApiError('invalidCredentials', 401)
  }
  if (!response.ok) {
    throw new ApiError('loginFailed', response.status)
  }

  const data = await response.json().catch(() => {
    throw new ApiError('loginFailed')
  })
  if (typeof data?.token !== 'string' || !data.token || typeof data.username !== 'string') {
    throw new ApiError('loginFailed')
  }
  return { token: data.token, username: data.username }
}
