import { useTranslation } from 'react-i18next'
import { ActionIcon, Button, Group, Menu, ScrollArea, Stack, Text, Title } from '@mantine/core'
import useChatStore from '../stores/chatStore.js'
import cleanText from '../utils/cleanText.js'

export default function ChannelList({ channels, currentChannelId, onSelect, connected }) {
  const { t } = useTranslation()
  const openModal = useChatStore((state) => state.openModal)
  const modalOpen = useChatStore((state) => state.modal !== null)
  return (
    <Stack p="md">
      <Group justify="space-between" wrap="nowrap">
        <Title order={2} size="h4">{t('channels.title')}</Title>
        <ActionIcon aria-label={t('channels.add')} title={t('channels.modal.add')} variant="subtle" disabled={!connected} onClick={() => openModal('add')}>
          {t('channels.add')}
        </ActionIcon>
      </Group>
      <ScrollArea h={{ base: 120, sm: 480 }} scrollbars="y" offsetScrollbars>
        <Stack gap="xs" component="nav" aria-label={t('channels.title')}>
          {channels.length === 0 && <Text c="dimmed">{t('channels.empty')}</Text>}
          {channels.map((channel) => (
            <Group key={channel.id} gap={4} wrap="nowrap" miw={0}>
              <Button
                flex={1}
                miw={0}
                variant={channel.id === currentChannelId ? 'filled' : 'subtle'}
                aria-pressed={channel.id === currentChannelId}
                onClick={() => onSelect(channel.id)}
                title={t('channels.label', { name: cleanText(channel.name) })}
              >
                <Text span truncate inherit>{t('channels.label', { name: cleanText(channel.name) })}</Text>
              </Button>
              {channel.removable && (
                <Menu withinPortal position="bottom-end" returnFocus={!modalOpen}>
                  <Menu.Target>
                    <ActionIcon variant="subtle" aria-label={t('channels.manage')} title={t('channels.label', { name: cleanText(channel.name) })} disabled={!connected}>
                      ⋮
                    </ActionIcon>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item onClick={() => openModal('rename', channel.id)}>{t('channels.rename')}</Menu.Item>
                    <Menu.Item color="red" onClick={() => openModal('remove', channel.id)}>{t('channels.remove')}</Menu.Item>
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
