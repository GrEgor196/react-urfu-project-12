import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { Button, Group, Stack, Text, TextInput } from '@mantine/core'
import { useForm } from '@mantine/form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import sendMessage from '../api/sendMessage.js'
import useAuthStore from '../stores/authStore.js'
import cacheMessage from '../utils/messageCache.js'

export default function MessageForm({ channelId, connected, onUnauthorized }) {
  const { t } = useTranslation()
  const token = useAuthStore((state) => state.token)
  const username = useAuthStore((state) => state.username)
  const queryClient = useQueryClient()
  const [error, setError] = useState(null)
  const mutation = useMutation({
    mutationFn: (body) => sendMessage({ body, channelId, username }, token),
    retry: false,
    networkMode: 'always',
    onSuccess: async (message) => {
      await cacheMessage(queryClient, token, message)
      if (useAuthStore.getState().token === token) {
        queryClient.invalidateQueries({ queryKey: ['chat', token, 'messages'] })
      }
    },
  })
  const form = useForm({
    initialValues: { body: '' },
    validate: { body: (value) => value.trim() ? null : t('validation.messageRequired') },
  })

  const handleSubmit = async ({ body }) => {
    if (!channelId || !connected || mutation.isPending || form.submitting) return
    setError(null)
    try {
      await mutation.mutateAsync(body.trim())
      form.reset()
    } catch (error) {
      if (error.status === 401 && useAuthStore.getState().token === token) {
        onUnauthorized()
      } else {
        setError(error.code ?? 'unknown')
      }
    }
  }

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack gap="xs">
        <Group wrap="nowrap" align="end">
          <TextInput
            flex={1}
            miw={0}
            label={t('messages.label')}
            placeholder={t('messages.placeholder')}
            autoFocus
            disabled={!channelId}
            readOnly={mutation.isPending}
            key={form.key('body')}
            {...form.getInputProps('body')}
          />
          <Button
            type="submit"
            loading={mutation.isPending}
            disabled={!channelId || !connected || !form.values.body.trim()}
          >
            {t('messages.send')}
          </Button>
        </Group>
        {error && <Text c="red" role="alert">{t(`errors.${error}`)}</Text>}
      </Stack>
    </form>
  )
}
