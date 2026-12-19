import { ActionIcon, Button, Group, Menu, ScrollArea, Stack, Text, Title } from '@mantine/core'
import useChatStore from '../stores/chatStore.js'

export default function ChannelList({ channels, currentChannelId, onSelect, connected }) {
  const openModal = useChatStore((state) => state.openModal)
  return (
    <Stack p="md">
      <Group justify="space-between" wrap="nowrap">
        <Title order={2} size="h4">Каналы</Title>
        <ActionIcon aria-label="Добавить канал" variant="subtle" disabled={!connected} onClick={() => openModal('add')}>
          +
        </ActionIcon>
      </Group>
      <ScrollArea h={{ base: 120, sm: 480 }} scrollbars="y" offsetScrollbars>
        <Stack gap="xs" component="nav" aria-label="Каналы">
          {channels.length === 0 && <Text c="dimmed">Каналов пока нет</Text>}
          {channels.map((channel) => (
            <Group key={channel.id} gap={4} wrap="nowrap" miw={0}>
              <Button
                flex={1}
                miw={0}
                variant={channel.id === currentChannelId ? 'filled' : 'subtle'}
                aria-pressed={channel.id === currentChannelId}
                onClick={() => onSelect(channel.id)}
                title={`# ${channel.name}`}
              >
                <Text span truncate inherit>{`# ${channel.name}`}</Text>
              </Button>
              {channel.removable && (
                <Menu withinPortal position="bottom-end">
                  <Menu.Target>
                    <ActionIcon variant="subtle" aria-label={`Управление каналом ${channel.name}`} disabled={!connected}>
                      ⋮
                    </ActionIcon>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item onClick={() => openModal('rename', channel.id)}>Переименовать</Menu.Item>
                    <Menu.Item color="red" onClick={() => openModal('remove', channel.id)}>Удалить</Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              )}
            </Group>
          ))}
        </Stack>
      </ScrollArea>
    </Stack>
  )
}
