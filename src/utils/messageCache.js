export default async function cacheMessage(queryClient, token, message, { authStore }) {
  const queryKey = ['chat', token, 'messages']
  await queryClient.cancelQueries({ queryKey })
  if (authStore.getState().token !== token) return

  queryClient.setQueryData(queryKey, (messages) => {
    if (!messages) return undefined
    if (messages.some(({ id }) => id === message.id)) return messages
    return [...messages, message]
  })
}
