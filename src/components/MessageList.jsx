import { ScrollArea, Stack, Text } from '@mantine/core'
import { useEffect, useRef } from 'react'

export default function MessageList({ messages }) {
  const viewport = useRef(null)
  const followMessages = useRef(true)
  const lastMessageId = messages.at(-1)?.id

  useEffect(() => {
    if (viewport.current && followMessages.current) {
      viewport.current.scrollTop = viewport.current.scrollHeight
    }
  }, [lastMessageId])

  return (
    <ScrollArea
      h={{ base: 260, sm: 400 }}
      scrollbars="y"
      offsetScrollbars
      viewportRef={viewport}
      onScrollPositionChange={({ y }) => {
        const element = viewport.current
        if (element) {
          followMessages.current = element.scrollHeight - element.clientHeight - y < 60
        }
      }}
    >
      <Stack gap="sm" role="log" aria-label="Сообщения канала">
        {messages.length === 0 && <Text c="dimmed">В этом канале пока нет сообщений</Text>}
        {messages.map((message) => (
          <Text key={message.id}>
            <Text span fw={700}>{message.username}: </Text>
            {message.body}
          </Text>
        ))}
      </Stack>
    </ScrollArea>
  )
}
