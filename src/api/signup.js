export default async function signup({ username, password }) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)
  try {
    const response = await fetch('/api/v1/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
      signal: controller.signal,
    })
    if (response.status === 409) {
      const error = new Error('Такой пользователь уже существует')
      error.status = 409
      throw error
    }
    if (!response.ok) throw new Error('Не удалось зарегистрироваться. Попробуйте ещё раз позже.')
    const data = await response.json()
    if (typeof data?.token !== 'string' || !data.token || typeof data.username !== 'string') {
      throw new Error('Не удалось зарегистрироваться. Некорректный ответ сервера.')
    }
    return { token: data.token, username: data.username }
  } catch (error) {
    if (error.status || error.message.startsWith('Не удалось')) throw error
    throw new Error('Не удалось подтвердить регистрацию. Проверьте подключение и попробуйте войти в аккаунт.')
  } finally {
    clearTimeout(timeout)
  }
}
