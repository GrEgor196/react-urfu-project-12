import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { Button, Group, Modal, Stack, Text, TextInput } from '@mantine/core'
import { hasLength, useForm } from '@mantine/form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import useAuthStore from '../stores/authStore.js'
import useChatStore from '../stores/chatStore.js'
import mutateChannel from '../api/channels.js'
import cacheChannel from '../utils/channelCache.js'
import useToast from '../hooks/useToast.js'
import cleanText from '../utils/cleanText.js'

export default function ChannelModal({ channels, connected, onUnauthorized }) {
  const { t } = useTranslation()
  const toast = useToast()
  const modal = useChatStore((state) => state.modal)
  const closeModal = useChatStore((state) => state.closeModal)
  const setCurrentChannelId = useChatStore((state) => state.setCurrentChannelId)
  const token = useAuthStore((state) => state.token)
  const queryClient = useQueryClient()
  const channel = channels.find(({ id }) => id === modal.channelId)
  const [error, setError] = useState(null)
  const form = useForm({
    initialValues: { name: cleanText(channel?.name ?? '') },
    validate: {
      name: (value) => {
        const cleanedName = cleanText(value.trim())
        const lengthError = hasLength({ min: 3, max: 20 }, t('validation.nameLength', { min: 3, max: 20 }))(cleanedName)
        if (lengthError) return lengthError
        return channels.some((item) => item.id !== modal.channelId
          && cleanText(item.name.trim()).toLowerCase() === cleanedName.toLowerCase())
          ? t('validation.uniqueChannel')
          : null
      },
    },
  })
  const mutation = useMutation({
    mutationFn: (name) => mutateChannel({ type: modal.type, id: modal.channelId, name }, token),
    retry: false,
    networkMode: 'always',
    onSuccess: (result) => cacheChannel(queryClient, token, modal.type, result),
  })

  const submit = async (name) => {
    if (mutation.isPending || !connected) return
    if (modal.type !== 'add' && !channel?.removable) return
    setError(null)
    try {
      const result = await mutation.mutateAsync(name)
      if (useAuthStore.getState().token !== token) return
      if (modal.type === 'add') setCurrentChannelId(result.id)
      toast.channelSuccess(modal.type)
      closeModal()
      queryClient.invalidateQueries({ queryKey: ['chat', token] })
    } catch (error) {
      if (useAuthStore.getState().token !== token) return
      if (error.status === 401) {
        onUnauthorized()
      } else {
        setError(error.code ?? 'unknown')
        if (error.status === 404) queryClient.invalidateQueries({ queryKey: ['chat', token] })
      }
    }
  }

  return (
    <Modal
      opened
      centered
      title={t(`channels.modal.${modal.type}`)}
      onClose={() => { if (!mutation.isPending) closeModal() }}
      closeOnEscape={!mutation.isPending}
      closeOnClickOutside={!mutation.isPending}
      withCloseButton={!mutation.isPending}
      closeButtonProps={{ 'aria-label': t('common.close') }}
    >
      <form onSubmit={modal.type === 'remove'
        ? (event) => { event.preventDefault(); submit() }
        : form.onSubmit(({ name }) => submit(name.trim()))}>
        <Stack>
          {modal.type === 'remove' ? (
            <Text>{t('channels.confirmRemove', { name: cleanText(channel?.name) })}</Text>
          ) : (
            <TextInput
              label={t('channels.name')}
              name="name"
              required
              data-autofocus
              autoFocus
              readOnly={mutation.isPending}
              {...form.getInputProps('name')}
              onFocus={(event) => {
                form.getInputProps('name').onFocus?.(event)
                event.currentTarget.select()
              }}
            />
          )}
          {error && <Text c="red" role="alert">{t(`errors.${error}`)}</Text>}
          {!connected && <Text c="dimmed">{t('connection.waiting')}</Text>}
          <Group justify="flex-end">
            <Button variant="default" onClick={closeModal} disabled={mutation.isPending}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              color={modal.type === 'remove' ? 'red' : undefined}
              loading={mutation.isPending}
              disabled={!connected}
              data-autofocus={modal.type === 'remove' || undefined}
            >
              {t(modal.type === 'remove' ? 'channels.remove' : 'common.save')}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}
