const serverError = 'Не удалось войти. Попробуйте ещё раз позже.'

export default async function login(credentials) {
  let response
  try {
    response = await fetch('/api/v1/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    })
  } catch {
    throw new Error('Ошибка сети. Проверьте подключение и попробуйте ещё раз.')
  }

  if (response.status === 401) {
    throw new Error('Неверные имя пользователя или пароль')
  }
  if (!response.ok) {
    throw new Error(serverError)
  }

  const data = await response.json().catch(() => {
    throw new Error(serverError)
  })
  if (typeof data?.token !== 'string' || !data.token || typeof data.username !== 'string') {
    throw new Error(serverError)
  }
  return { token: data.token, username: data.username }
}
