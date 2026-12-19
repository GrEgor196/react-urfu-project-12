import { ScrollArea, Stack, Text } from '@mantine/core'

export default function MessageList({ messages }) {
  return (
    <ScrollArea h={{ base: 260, sm: 400 }} offsetScrollbars>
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
