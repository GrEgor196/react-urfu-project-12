export default async function sendMessage(message, token) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)

  try {
    const response = await fetch('/api/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(message),
      signal: controller.signal,
    })

    if (!response.ok) {
      const error = new Error('Не удалось отправить сообщение. Попробуйте ещё раз.')
      error.status = response.status
      throw error
    }

    const data = await response.json()
    if (!data?.id || typeof data.body !== 'string' || !data.channelId) {
      throw new Error('Не удалось подтвердить отправку. Проверьте чат перед повторной попыткой.')
    }
    return data
  } catch (error) {
    if (error.status || error.message.startsWith('Не удалось')) throw error
    throw new Error('Не удалось подтвердить отправку. Проверьте подключение и чат перед повторной попыткой.')
  } finally {
    clearTimeout(timeout)
  }
}
