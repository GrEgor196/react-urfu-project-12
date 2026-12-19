import { useTranslation } from 'react-i18next'
import { ScrollArea, Stack, Text } from '@mantine/core'
import { useEffect, useRef } from 'react'
import cleanText from '../utils/cleanText.js'

export default function MessageList({ messages }) {
  const { t } = useTranslation()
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
      <Stack gap="sm" role="log" aria-label={t('messages.log')}>
        {messages.length === 0 && <Text c="dimmed">{t('messages.empty')}</Text>}
        {messages.map((message) => (
          <Text key={message.id}>
            <Text span fw={700}>{t('messages.author', { username: message.username })}</Text>
            {cleanText(message.body)}
          </Text>
        ))}
      </Stack>
    </ScrollArea>
  )
}
