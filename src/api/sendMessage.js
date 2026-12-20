import ApiError from './ApiError.js'
import apiRoutes from './routes.js'
import cleanText from '../utils/cleanText.js'

export default async function sendMessage(message, token) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)

  try {
    const response = await fetch(apiRoutes.messages(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ ...message, body: cleanText(message.body) }),
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new ApiError('messageFailed', response.status)
    }

    const data = await response.json()
    if (!data?.id || typeof data.body !== 'string' || !data.channelId) {
      throw new ApiError('messageInvalidResponse')
    }
    return data
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError('messageUnconfirmed')
  } finally {
    clearTimeout(timeout)
  }
}
