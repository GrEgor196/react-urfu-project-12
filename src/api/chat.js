export default async function getChatData(resource, token, signal) {
  const response = await fetch(`/api/v1/${resource}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  })

  if (!response.ok) {
    const error = new Error('Не удалось загрузить данные чата')
    error.status = response.status
    throw error
  }

  const data = await response.json()
  if (!Array.isArray(data)) {
    throw new Error('Некорректный ответ сервера')
  }
  return data
}
