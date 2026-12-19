import ApiError from './ApiError.js'

export default async function getChatData(resource, token, signal) {
  const response = await fetch(`/api/v1/${resource}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  })

  if (!response.ok) {
    throw new ApiError('chatLoad', response.status)
  }

  const data = await response.json()
  if (!Array.isArray(data)) {
    throw new ApiError('invalidResponse')
  }
  return data
}
