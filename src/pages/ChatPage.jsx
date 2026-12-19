import { lazy, Suspense, useEffect } from 'react'
import { Alert, Button, Container, Grid, Group, Loader, Paper, Stack, Text, Title } from '@mantine/core'
import useAuthStore from '../stores/authStore.js'
import useChatStore from '../stores/chatStore.js'
import useChatData from '../hooks/useChatData.js'
import useChatSocket from '../hooks/useChatSocket.js'
import MessageList from '../components/MessageList.jsx'
import MessageForm from '../components/MessageForm.jsx'

const ChannelModal = lazy(() => import('../components/ChannelModal.jsx'))
const ChannelList = lazy(() => import('../components/ChannelList.jsx'))

export default function ChatPage({ socket }) {
  const username = useAuthStore((state) => state.username)
  const currentChannelId = useChatStore((state) => state.currentChannelId)
  const setCurrentChannelId = useChatStore((state) => state.setCurrentChannelId)
  const modal = useChatStore((state) => state.modal)
  const closeModal = useChatStore((state) => state.closeModal)
  const { channels, messages, logout } = useChatData()
  const connected = useChatSocket(socket)
  const channelList = channels.data ?? []
  const currentChannel = channelList.find(({ id }) => id === currentChannelId)
    ?? channelList.find(({ name }) => name === 'general')
    ?? channelList[0]
  const channelId = currentChannel?.id ?? null
  const channelMessages = (messages.data ?? []).filter((message) => message.channelId === channelId)

  useEffect(() => {
    if (channels.isSuccess && messages.isSuccess && channelId !== currentChannelId) {
      setCurrentChannelId(channelId)
    }
  }, [channels.isSuccess, messages.isSuccess, channelId, currentChannelId, setCurrentChannelId])

  useEffect(() => {
    if (modal?.channelId && channels.isSuccess
      && !channels.data.some(({ id }) => id === modal.channelId)) {
      closeModal()
    }
  }, [modal, channels.isSuccess, channels.data, closeModal])

  const isError = channels.isError || messages.isError
  const hasData = channels.data !== undefined && messages.data !== undefined
  const isLoading = channels.isPending || messages.isPending

  return (
    <Container component="main" size="xl" py="md">
      <Stack>
        <Group justify="space-between">
          <Title order={1}>Hexlet Chat</Title>
          <Group>
            <Text>{username}</Text>
            <Button variant="default" onClick={logout}>Выйти</Button>
          </Group>
        </Group>
        {!connected && (
          <Alert color="yellow" title="Нет соединения с чатом">
            Отправка станет доступна после восстановления связи.
          </Alert>
        )}
        {isError && (
          <Alert color="red" title="Не удалось загрузить данные чата">
            <Stack gap="sm">
              <Text>Проверьте подключение и попробуйте ещё раз.</Text>
              <Button
                onClick={() => {
                  if (channels.isError) channels.refetch()
                  if (messages.isError) messages.refetch()
                }}
                loading={channels.isFetching || messages.isFetching}
              >
                Повторить
              </Button>
            </Stack>
          </Alert>
        )}
        {!hasData && isLoading && !isError ? (
          <Group role="status" aria-label="Загрузка чата" justify="center" py="xl">
            <Loader size="sm" />
            <Text>Загрузка чата...</Text>
          </Group>
        ) : hasData ? (
          <Paper withBorder>
            <Grid gutter={0}>
              <Grid.Col span={{ base: 12, sm: 3 }} miw={0}>
                <Suspense fallback={<Loader size="sm" role="status" aria-label="Загрузка списка каналов" />}>
                  <ChannelList channels={channelList} currentChannelId={channelId} onSelect={setCurrentChannelId} connected={connected} />
                </Suspense>
              </Grid.Col>
              <Grid.Col span={{ base: 12, sm: 9 }} miw={0}>
                <Stack p="md" miw={0}>
                  <Title order={2} size="h4" lineClamp={1} title={currentChannel?.name}>{currentChannel ? `# ${currentChannel.name}` : 'Выберите канал'}</Title>
                  <Text size="sm" c="dimmed">Сообщений: {channelMessages.length}</Text>
                  <MessageList key={`messages-${channelId}`} messages={channelMessages} />
                  <MessageForm key={`form-${channelId}`} channelId={channelId} connected={connected} onUnauthorized={logout} />
                </Stack>
              </Grid.Col>
            </Grid>
          </Paper>
        ) : null}
        {modal && (
          <Suspense fallback={<Loader size="sm" role="status" aria-label="Загрузка окна" />}>
            <ChannelModal key={`${modal.type}-${modal.channelId}`} channels={channelList} connected={connected} onUnauthorized={logout} />
          </Suspense>
        )}
      </Stack>
    </Container>
  )
}
