export default async function mutateChannel({ type, id, name }, token) {
  const methods = { add: 'POST', rename: 'PATCH', remove: 'DELETE' }
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)

  try {
    const response = await fetch(`/api/v1/channels${type === 'add' ? '' : `/${encodeURIComponent(id)}`}`, {
      method: methods[type],
      headers: {
        Authorization: `Bearer ${token}`,
        ...(type !== 'remove' && { 'Content-Type': 'application/json' }),
      },
      ...(type !== 'remove' && { body: JSON.stringify({ name }) }),
      signal: controller.signal,
    })
    if (!response.ok) {
      const error = new Error(response.status === 404
        ? 'Канал больше не существует.'
        : 'Не удалось изменить канал. Попробуйте ещё раз.')
      error.status = response.status
      throw error
    }
    const channel = await response.json()
    if (!channel?.id || (type !== 'remove' && typeof channel.name !== 'string')) {
      throw new Error('Некорректный ответ сервера.')
    }
    return channel
  } catch (error) {
    if (error.status) throw error
    throw new Error('Не удалось подтвердить изменение. Проверьте подключение и список каналов перед повторной попыткой.')
  } finally {
    clearTimeout(timeout)
  }
}
