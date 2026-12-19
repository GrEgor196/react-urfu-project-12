import { Button, ScrollArea, Stack, Text, Title } from '@mantine/core'

export default function ChannelList({ channels, currentChannelId, onSelect }) {
  return (
    <Stack p="md">
      <Title order={2} size="h4">Каналы</Title>
      <ScrollArea h={{ base: 120, sm: 480 }}>
        <Stack gap="xs" component="nav" aria-label="Каналы">
          {channels.length === 0 && <Text c="dimmed">Каналов пока нет</Text>}
          {channels.map((channel) => (
            <Button
              key={channel.id}
              fullWidth
              variant={channel.id === currentChannelId ? 'filled' : 'subtle'}
              aria-pressed={channel.id === currentChannelId}
              onClick={() => onSelect(channel.id)}
            >
              {`# ${channel.name}`}
            </Button>
          ))}
        </Stack>
      </ScrollArea>
    </Stack>
  )
}
