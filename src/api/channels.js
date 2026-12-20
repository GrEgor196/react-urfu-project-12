import ApiError from './ApiError.js'
import apiRoutes from './routes.js'
import cleanText from '../utils/cleanText.js'

export default async function mutateChannel({ type, id, name }, token) {
  const methods = { add: 'POST', rename: 'PATCH', remove: 'DELETE' }
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)

  try {
    const response = await fetch(type === 'add' ? apiRoutes.channels() : apiRoutes.channel(id), {
      method: methods[type],
      headers: {
        Authorization: `Bearer ${token}`,
        ...(type !== 'remove' && { 'Content-Type': 'application/json' }),
      },
      ...(type !== 'remove' && { body: JSON.stringify({ name: cleanText(name) }) }),
      signal: controller.signal,
    })
    if (!response.ok) {
      throw new ApiError(response.status === 404 ? 'channelNotFound' : 'channelFailed', response.status)
    }
    const channel = await response.json()
    if (!channel?.id || (type !== 'remove' && typeof channel.name !== 'string')) {
      throw new ApiError('invalidResponse')
    }
    return channel
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError('channelUnconfirmed')
  } finally {
    clearTimeout(timeout)
  }
}
