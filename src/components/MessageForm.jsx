import { useTranslation } from 'react-i18next'
import { useEffect, useRef, useState } from 'react'
import { Button, Group, Stack, Text, TextInput } from '@mantine/core'
import { useForm } from '@mantine/form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import sendMessage from '../api/sendMessage.js'
import useAuthStore from '../stores/authStore.js'
import cacheMessage from '../utils/messageCache.js'
import useAppStores from '../stores/StoresContext.js'

export default function MessageForm({ channelId, connected, onUnauthorized }) {
  const stores = useAppStores()
  const { authStore } = stores
  const { t } = useTranslation()
  const token = useAuthStore((state) => state.token)
  const username = useAuthStore((state) => state.username)
  const queryClient = useQueryClient()
  const [error, setError] = useState(null)
  const active = useRef(false)
  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])
  const mutation = useMutation({
    mutationFn: (body) => sendMessage({ body, channelId, username }, token),
    retry: false,
    networkMode: 'always',
    onSuccess: async (message) => {
      await cacheMessage(queryClient, token, message, stores)
      if (authStore.getState().token === token) {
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
      if (!active.current || authStore.getState().token !== token) return
      if (error.status === 401) {
        onUnauthorized()
      } else {
        setError(error.code ?? 'unknown')
      }
    }
  }

  return (
    <form onSubmit={(event) => form.onSubmit(handleSubmit)(event)}>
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
