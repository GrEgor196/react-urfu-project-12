import useAuthStore from '../stores/authStore.js'
import useChatStore from '../stores/chatStore.js'

export default async function cacheChannel(queryClient, token, type, channel) {
  const channelsKey = ['chat', token, 'channels']
  const messagesKey = ['chat', token, 'messages']
  await Promise.all([
    queryClient.cancelQueries({ queryKey: channelsKey }),
    ...(type === 'remove' ? [queryClient.cancelQueries({ queryKey: messagesKey })] : []),
  ])
  if (useAuthStore.getState().token !== token) return

  queryClient.setQueryData(channelsKey, (channels) => {
    if (!channels) return undefined
    if (type === 'remove') return channels.filter(({ id }) => id !== channel.id)
    const exists = channels.some(({ id }) => id === channel.id)
    if (exists) return channels.map((item) => item.id === channel.id ? { ...item, ...channel } : item)
    return type === 'add' ? [...channels, channel] : channels
  })

  if (type === 'remove') {
    queryClient.setQueryData(messagesKey, (messages) => messages?.filter(({ channelId }) => channelId !== channel.id))
    const state = useChatStore.getState()
    if (state.currentChannelId === channel.id) {
      const channels = queryClient.getQueryData(channelsKey) ?? []
      state.setCurrentChannelId((channels.find(({ name }) => name === 'general') ?? channels[0])?.id ?? null)
    }
    if (state.modal?.channelId === channel.id) state.closeModal()
  }
}
